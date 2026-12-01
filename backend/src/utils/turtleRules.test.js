import assert from "node:assert/strict";
import test from "node:test";
import {
  TURTLE_CORRECT_ANSWER_POINTS,
  TURTLE_WRONG_ANSWER_COOLDOWN_SECONDS,
  getTurtleCooldownSecondsRemaining,
  getTurtleWrongAnswerDeduction,
} from "./turtleRules.js";

test("Turtle scoring awards five points and caps wrong-answer deduction at available points", () => {
  assert.equal(TURTLE_CORRECT_ANSWER_POINTS, 5);
  assert.equal(getTurtleWrongAnswerDeduction(10), 2);
  assert.equal(getTurtleWrongAnswerDeduction(1), 1);
  assert.equal(getTurtleWrongAnswerDeduction(0), 0);
});

test("Turtle wrong-answer cooldown lasts five seconds and expires cleanly", () => {
  const now = 1_000_000;
  const cooldownUntil = new Date(now + 5_000);

  assert.equal(TURTLE_WRONG_ANSWER_COOLDOWN_SECONDS, 5);
  assert.equal(getTurtleCooldownSecondsRemaining(cooldownUntil, now), 5);
  assert.equal(
    getTurtleCooldownSecondsRemaining(cooldownUntil, now + 4_100),
    1,
  );
  assert.equal(
    getTurtleCooldownSecondsRemaining(cooldownUntil, now + 5_000),
    0,
  );
});
