import {
  ROOT_CONTEXT,
  SpanStatusCode,
  trace,
  TraceFlags,
  type Context,
  type Span,
  type SpanContext,
  type Tracer,
} from '@opentelemetry/api';
import {
  NodeTracerProvider,
  type IdGenerator,
  type ReadableSpan,
  type SpanProcessor,
} from '@opentelemetry/sdk-trace-node';

import type { CapturePolicy } from '@continuity/contracts/runtime';
import {
  boundedReasonCode,
  continuityAttributes,
  SEMCONV_VERSION,
} from '@continuity/contracts/runtime';
import type { SpanHandle, SpanOptions, TelemetryPort } from '@continuity/core';
import type { FileDiagnosticsStore } from '@continuity/storage';

const TRACEPARENT = /^([0-9a-f]{2})-([0-9a-f]{32})-([0-9a-f]{16})-([0-9a-f]{2})$/;

/**
 * Continue an incoming W3C trace when a Signal envelope carries one, so an
 * accepted Signal keeps the trace of whatever produced it.
 */
function parentContextFor(traceparent: string | undefined): Context {
  if (!traceparent) return ROOT_CONTEXT;
  const match = TRACEPARENT.exec(traceparent.trim());
  if (!match) return ROOT_CONTEXT;
  const [, , traceId, spanId, flags] = match;
  if (!traceId || !spanId || !flags) return ROOT_CONTEXT;
  const spanContext: SpanContext = {
    traceId,
    spanId,
    traceFlags: Number.parseInt(flags, 16) & TraceFlags.SAMPLED,
    isRemote: true,
  };
  return trace.setSpanContext(ROOT_CONTEXT, spanContext);
}

/**
 * Writes ended spans to expiring local storage. It exists only under
 * `--capture diagnostic`; under `minimal` and `standard` no processor is
 * registered at all, so there is nothing to disable and nothing to leak.
 *
 * Every write is best-effort. Retention failure cannot change a Run outcome.
 */
class LocalDiagnosticSpanProcessor implements SpanProcessor {
  readonly #store: FileDiagnosticsStore;
  #pending: Promise<void> = Promise.resolve();

  constructor(store: FileDiagnosticsStore) {
    this.#store = store;
  }

  onStart(): void {
    // Nothing is retained until a span ends and its attributes are final.
  }

  onEnd(span: ReadableSpan): void {
    const attributes: Record<string, string> = {};
    for (const [key, value] of Object.entries(span.attributes)) {
      // Only allowlisted, bounded attributes are ever written down.
      if (typeof value === 'string') attributes[key] = value;
    }
    const record = {
      name: span.name,
      trace_id: span.spanContext().traceId,
      span_id: span.spanContext().spanId,
      started_at: new Date(hrTimeToMillis(span.startTime)).toISOString(),
      ended_at: new Date(hrTimeToMillis(span.endTime)).toISOString(),
      attributes,
    };
    this.#pending = this.#pending.then(() => this.#store.record(record));
  }

  async forceFlush(): Promise<void> {
    await this.#pending;
  }

  async shutdown(): Promise<void> {
    await this.#pending;
  }
}

function hrTimeToMillis([seconds, nanos]: [number, number]): number {
  return seconds * 1000 + nanos / 1e6;
}

export interface OpenTelemetryOptions {
  readonly capturePolicy: CapturePolicy;
  readonly diagnostics?: FileDiagnosticsStore;
  /**
   * Trace and span identifiers derived from the command's idempotency key.
   * The default key is a fresh UUID, so identifiers stay unique per invocation;
   * a command deliberately retried with the same key reuses its trace, which is
   * what a retry should look like. It also makes the ledger byte-comparable
   * across presentation and capture settings, which is how the invariance
   * property is proven rather than asserted.
   */
  readonly idGenerator?: IdGenerator;
}

/**
 * OpenTelemetry with **no exporter**. The dependency is taken for real W3C
 * trace and span identifiers rather than a hand-rolled second definition of
 * trace context; OTLP export stays out of scope and off, and local inspection
 * is complete without a Collector.
 */
export class OpenTelemetryAdapter implements TelemetryPort {
  readonly #tracer: Tracer;
  readonly #provider: NodeTracerProvider;

  constructor(options: OpenTelemetryOptions) {
    const spanProcessors: SpanProcessor[] =
      options.capturePolicy === 'diagnostic' && options.diagnostics
        ? [new LocalDiagnosticSpanProcessor(options.diagnostics)]
        : [];
    this.#provider = new NodeTracerProvider({
      spanProcessors,
      ...(options.idGenerator ? { idGenerator: options.idGenerator } : {}),
    });
    this.#tracer = this.#provider.getTracer('continuity', SEMCONV_VERSION);
  }

  startSpan(name: string, options?: SpanOptions): SpanHandle {
    const span: Span = this.#tracer.startSpan(
      name,
      { attributes: continuityAttributes(options?.attributes ?? {}) },
      parentContextFor(options?.parentTraceparent),
    );
    const context = span.spanContext();
    return {
      traceId: context.traceId,
      traceparent:
        `00-${context.traceId}-${context.spanId}-` +
        `${(context.traceFlags & TraceFlags.SAMPLED).toString(16).padStart(2, '0')}`,
      setAttributes: (attributes) => {
        span.setAttributes(continuityAttributes(attributes));
      },
      recordFailure: (reasonCode, message) => {
        span.setStatus({ code: SpanStatusCode.ERROR, message });
        span.setAttributes(
          continuityAttributes({ 'continuity.reason_code': boundedReasonCode(reasonCode) }),
        );
      },
      end: () => span.end(),
    };
  }

  async shutdown(): Promise<void> {
    await this.#provider.shutdown();
  }
}

/**
 * Telemetry must never be the reason a command fails, so the port is wrapped:
 * an instrumentation error degrades to no telemetry, never to a changed
 * outcome.
 */
export function resilientTelemetry(inner: TelemetryPort): TelemetryPort {
  const noopHandle = (traceId: string): SpanHandle => ({
    traceId,
    // The all-zero span id continues W3C's "no trace": a child started from it
    // gets no trace either, which is the honest answer when instrumentation
    // failed, rather than a plausible-looking correlation.
    traceparent: `00-${traceId}-${'0'.repeat(16)}-00`,
    setAttributes: () => undefined,
    recordFailure: () => undefined,
    end: () => undefined,
  });

  return {
    startSpan(name, options) {
      let handle: SpanHandle;
      try {
        handle = inner.startSpan(name, options);
      } catch {
        // The all-zero trace id is W3C's explicit "no trace", not a fabricated
        // identifier: it says that correlation is unavailable rather than
        // inventing a plausible one.
        return noopHandle('0'.repeat(32));
      }
      return {
        traceId: handle.traceId,
        traceparent: handle.traceparent,
        setAttributes: (attributes) => {
          try {
            handle.setAttributes(attributes);
          } catch {
            // Ignored: an attribute that cannot be recorded is not an outcome.
          }
        },
        recordFailure: (reasonCode, message) => {
          try {
            handle.recordFailure(reasonCode, message);
          } catch {
            // Ignored, for the same reason.
          }
        },
        end: () => {
          try {
            handle.end();
          } catch {
            // Ignored, for the same reason.
          }
        },
      };
    },
  };
}

/**
 * A deterministic W3C identifier source. The digest chain keeps identifiers
 * unpredictable from the outside while making them a pure function of the
 * command's idempotency key.
 */
export function seededIdGenerator(seed: string, sha256: (input: string) => string): IdGenerator {
  let counter = 0;
  const hex = (kind: string, length: number): string => {
    counter += 1;
    return sha256(`${seed} ${kind} ${counter}`).slice('sha256:'.length, 'sha256:'.length + length);
  };
  return {
    generateTraceId: () => hex('trace', 32),
    generateSpanId: () => hex('span', 16),
  };
}
