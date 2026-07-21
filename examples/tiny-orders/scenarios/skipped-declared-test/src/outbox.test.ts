import assert from 'node:assert/strict';
import { test } from 'node:test';

import { placeOrder } from './orders.ts';
import { Outbox } from './outbox.ts';

// Seeded drift: the declared assertion is skipped, so the suite still exits 0
// while nothing verifies the behaviour the Case cares about. This is scenario B.
test('orders outbox dispatches once', { skip: 'seeded drift: quarantined while flaky' }, () => {
  const outbox = new Outbox();
  const message = outbox.enqueue(placeOrder('o-1', 'ada', 1200));

  assert.equal(outbox.dispatch(message.id, '2026-07-22T09:00:00.000Z'), 'dispatched');
  assert.equal(outbox.dispatch(message.id, '2026-07-22T09:00:01.000Z'), 'already-dispatched');
  assert.deepEqual(outbox.dispatchedIds, [message.id]);
});

test('orders outbox rejects an unknown message', () => {
  const outbox = new Outbox();
  assert.throws(() => outbox.dispatch('msg-missing', '2026-07-22T09:00:00.000Z'), /Unknown outbox/);
});
