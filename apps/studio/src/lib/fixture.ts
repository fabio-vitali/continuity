export function firstOrThrow<T>(items: readonly T[], context: string): T {
  const item = items[0];
  if (item === undefined) {
    throw new Error(`Fixture invariant failed: ${context}`);
  }
  return item;
}

export function findOrThrow<T>(
  items: readonly T[],
  predicate: (item: T) => boolean,
  context: string,
): T {
  const item = items.find(predicate);
  if (item === undefined) {
    throw new Error(`Fixture invariant failed: ${context}`);
  }
  return item;
}
