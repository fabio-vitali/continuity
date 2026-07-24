import type { AvailableModel, Effort, Run } from '@continuity/contracts';

// Demo cost model. The recorded choice of model/effort/context is product truth; this
// derived figure is an explanation/diagnostics estimate only and is never persisted.
// Real token and cost accounting is runtime telemetry.
export const effortCostFactor: Record<Effort, number> = {
  low: 1,
  medium: 1.6,
  high: 2.6,
  xhigh: 3.6,
  max: 5,
};

export function resolveModel(
  modelCatalog: readonly AvailableModel[],
  modelId: string,
): AvailableModel | undefined {
  return modelCatalog.find((model) => model.id === modelId);
}

// costRelative × f(effort, estTokens), relative to the cheapest model at low effort.
export function estimateStepCost(model: AvailableModel, effort: Effort, estTokens: number): number {
  return model.costRelative * effortCostFactor[effort] * (estTokens / 1_000);
}

export interface StepCostLine {
  stepId: string;
  title: string;
  modelId: string;
  modelLabel: string;
  effort: Effort;
  estTokens: number;
  cost: number;
}

export function runCostLines(run: Run, modelCatalog: readonly AvailableModel[]): StepCostLine[] {
  return run.steps.flatMap((step) => {
    const execution = step.execution;
    const estTokens = execution?.composedContext?.estTokens;
    if (!execution || estTokens === undefined) return [];
    const model = resolveModel(modelCatalog, execution.modelId);
    if (!model) return [];
    return [
      {
        stepId: step.id,
        title: step.title,
        modelId: model.id,
        modelLabel: model.label,
        effort: execution.effort,
        estTokens,
        cost: estimateStepCost(model, execution.effort, estTokens),
      },
    ];
  });
}

export function estimateRunCost(run: Run, modelCatalog: readonly AvailableModel[]): number {
  return runCostLines(run, modelCatalog).reduce((total, line) => total + line.cost, 0);
}

export function formatCostUnits(value: number): string {
  const rounded = value >= 100 ? Math.round(value) : Math.round(value * 10) / 10;
  return `≈ ${rounded} cu`;
}

export function formatTokens(value: number): string {
  if (value < 1_000) return `${value} tok`;
  return `${(value / 1_000).toFixed(1)}k tok`;
}

/**
 * The one sentence that travels with every token estimate the product shows.
 * The estimate measures the composed slices; a provider measures the whole
 * message, so its count runs higher. No second number and no ratio is stated
 * here: a measured ratio would go stale the way a price table does, so it is
 * dated in the ADRs instead.
 */
export const EST_TOKENS_CAVEAT =
  'Estimated from the composed slices only. A provider counts the whole message it receives ' +
  'and reports a higher input-token count.';
