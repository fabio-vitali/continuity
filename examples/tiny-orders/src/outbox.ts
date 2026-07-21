import type { Order } from './orders.ts';

/**
 * A transactional-outbox style dispatcher. Dispatching twice is the interesting
 * failure: it is exactly the kind of behaviour a project wants a Check to pin
 * down, which is why it is the assertion Continuity's fixture names.
 */
export interface OutboxMessage {
  readonly id: string;
  readonly orderId: string;
  dispatchedAt: string | null;
}

export type DispatchResult = 'dispatched' | 'already-dispatched';

export class Outbox {
  readonly #messages = new Map<string, OutboxMessage>();
  readonly #dispatched: string[] = [];

  enqueue(order: Order): OutboxMessage {
    const message: OutboxMessage = {
      id: `msg-${order.id}`,
      orderId: order.id,
      dispatchedAt: null,
    };
    this.#messages.set(message.id, message);
    return message;
  }

  dispatch(messageId: string, at: string): DispatchResult {
    const message = this.#messages.get(messageId);
    if (!message) throw new Error(`Unknown outbox message: ${messageId}`);
    if (message.dispatchedAt !== null) return 'already-dispatched';
    message.dispatchedAt = at;
    this.#dispatched.push(messageId);
    return 'dispatched';
  }

  get dispatchedIds(): readonly string[] {
    return [...this.#dispatched];
  }
}
