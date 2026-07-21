/** A very small orders domain. It exists to give the outbox something to dispatch. */
export interface Order {
  readonly id: string;
  readonly customer: string;
  readonly totalCents: number;
}

export function totalCents(orders: readonly Order[]): number {
  return orders.reduce((sum, order) => sum + order.totalCents, 0);
}

export function placeOrder(id: string, customer: string, totalCents: number): Order {
  if (totalCents <= 0) throw new Error(`An order total must be positive: ${totalCents}`);
  return { id, customer, totalCents };
}
