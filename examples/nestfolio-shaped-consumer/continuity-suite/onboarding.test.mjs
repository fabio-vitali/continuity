// A DETERMINISTIC HERMETIC STUB — this is fixture behaviour, labelled as such.
//
// This file stands in for the bound test command of a consumer whose
// package.json mirrors Nestfolio's multi-script shape. It exercises a tiny,
// self-contained portfolio domain and needs no network, no AWS, no Angular, and
// no Nx. Nestfolio's real `nx run-many -t test` fan-out and its real suite are
// never installed or run here: onboarding a project's *declaration* is not
// running its *suite*.
//
// `node --test --test-reporter=tap` prints one `ok N - <name>` line per test.
// The Case's completion conditions name these assertions by their exact text, so
// `official.declared-test-passes` decides each condition from this report.
import assert from 'node:assert/strict';
import { test } from 'node:test';

/** The whole domain: the value of a portfolio is the sum of shares × price. */
function portfolioValue(holdings) {
  return holdings.reduce((total, holding) => {
    if (holding.shares < 0) throw new RangeError('a holding cannot have negative shares');
    return total + holding.shares * holding.price;
  }, 0);
}

test('an empty portfolio is worth zero', () => {
  assert.equal(portfolioValue([]), 0);
});

test('a portfolio sums its holdings', () => {
  assert.equal(
    portfolioValue([
      { shares: 2, price: 10 },
      { shares: 1, price: 5 },
    ]),
    25,
  );
});

test('a portfolio rejects a negative holding', () => {
  assert.throws(() => portfolioValue([{ shares: -1, price: 10 }]), /negative shares/);
});
