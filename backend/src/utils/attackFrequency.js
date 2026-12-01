import { randomInt } from "node:crypto";

const frequencyRanges = {
  blackout: {
    none: [7, 9],
    basic: [6, 8],
    advanced: [5, 7],
  },
  blur: {
    none: [10, 14],
    basic: [9, 12],
    advanced: [8, 10],
  },
};

const randomInRange = (randomInteger, [minimum, maximum]) =>
  randomInteger(minimum, maximum + 1);

const rollAttackFrequencyCounts = (attackType, randomInteger = randomInt) => {
  const ranges = frequencyRanges[attackType];
  if (!ranges) {
    return null;
  }

  const none = randomInRange(randomInteger, ranges.none);
  const basic = Math.min(randomInRange(randomInteger, ranges.basic), none - 1);
  const advanced = Math.min(
    randomInRange(randomInteger, ranges.advanced),
    basic - 1,
  );

  return { none, basic, advanced, premium: 0 };
};

export { rollAttackFrequencyCounts };
