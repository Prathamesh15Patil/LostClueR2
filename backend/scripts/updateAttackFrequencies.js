import "dotenv/config";
import mongoose from "mongoose";
import Attack from "../src/models/attack.model.js";

const frequencyUpdates = [
  { attackType: "blur", occurrences: 12 },
  { attackType: "blackout", occurrences: 8 },
];

const run = async () => {
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI must be set before updating attack frequencies");
  }

  await mongoose.connect(process.env.MONGO_URI);
  try {
    for (const { attackType, occurrences } of frequencyUpdates) {
      const result = await Attack.updateOne(
        { attackType },
        { $set: { "configuration.occurrences": occurrences } },
      );

      if (result.matchedCount !== 1) {
        throw new Error(
          `Expected one ${attackType} attack, found ${result.matchedCount}`,
        );
      }

      console.log(`${attackType}: set occurrences to ${occurrences}`);
    }
  } finally {
    await mongoose.disconnect();
  }
};

run().catch((error) => {
  console.error("Failed to update attack frequencies:", error);
  process.exitCode = 1;
});
