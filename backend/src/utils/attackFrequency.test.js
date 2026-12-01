import assert from "node:assert/strict";
import test from "node:test";
import { rollAttackFrequencyCounts } from "./attackFrequency.js";

test("rolls blackout counts within defence-tier ranges and in descending order", () => {
  const lowestRoll = rollAttackFrequencyCounts("blackout", (minimum) => minimum);
  const highestRoll = rollAttackFrequencyCounts(
    "blackout",
    (_minimum, maximum) => maximum - 1,
  );

  assert.deepEqual(lowestRoll, {
    none: 7,
    basic: 6,
    advanced: 5,
    premium: 0,
  });
  assert.deepEqual(highestRoll, {
    none: 9,
    basic: 8,
    advanced: 7,
    premium: 0,
  });
});

test("rolls blur counts within defence-tier ranges and in descending order", () => {
  const lowestRoll = rollAttackFrequencyCounts("blur", (minimum) => minimum);
  const highestRoll = rollAttackFrequencyCounts(
    "blur",
    (_minimum, maximum) => maximum - 1,
  );

  assert.deepEqual(lowestRoll, {
    none: 10,
    basic: 9,
    advanced: 8,
    premium: 0,
  });
  assert.deepEqual(highestRoll, {
    none: 14,
    basic: 12,
    advanced: 10,
    premium: 0,
  });
});

test("does not roll frequencies for attacks without randomized frequency bands", () => {
  assert.equal(rollAttackFrequencyCounts("screen_shake"), null);
});
