const TURTLE_CORRECT_ANSWER_POINTS = 5;
const TURTLE_WRONG_ANSWER_PENALTY_POINTS = 2;
const TURTLE_WRONG_ANSWER_COOLDOWN_SECONDS = 5;

const getTurtleWrongAnswerDeduction = (points) =>
  Math.min(TURTLE_WRONG_ANSWER_PENALTY_POINTS, Math.max(0, points));

const getTurtleCooldownSecondsRemaining = (cooldownUntil, now = Date.now()) => {
  const cooldownTimestamp =
    cooldownUntil instanceof Date
      ? cooldownUntil.getTime()
      : new Date(cooldownUntil).getTime();

  if (!Number.isFinite(cooldownTimestamp)) {
    return 0;
  }

  return Math.max(0, Math.ceil((cooldownTimestamp - now) / 1000));
};

export {
  TURTLE_CORRECT_ANSWER_POINTS,
  TURTLE_WRONG_ANSWER_COOLDOWN_SECONDS,
  getTurtleCooldownSecondsRemaining,
  getTurtleWrongAnswerDeduction,
};
