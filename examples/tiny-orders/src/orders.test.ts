import assert from 'node:assert/strict';
import { test } from 'node:test';

import { placeOrder, totalCents } from './orders.ts';

test('orders sum their totals', () => {
  const orders = [placeOrder('o-1', 'ada', 1200), placeOrder('o-2', 'grace', 800)];
  assert.equal(totalCents(orders), 2000);
});

test('orders reject a non-positive total', () => {
  assert.throws(() => placeOrder('o-3', 'edsger', 0), /must be positive/);
});
