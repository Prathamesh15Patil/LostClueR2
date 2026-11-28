import dotenv from "dotenv";
import mongoose from "mongoose";
import { readdir, readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

import Team from "../src/models/team.model.js";
import GameRound from "../src/models/gameRound.model.js";
import Question from "../src/models/question.model.js";
import Attack from "../src/models/attack.model.js";
import Defence from "../src/models/defence.model.js";
import RoundProgress from "../src/models/roundProgress.model.js";

dotenv.config({
  path: fileURLToPath(new URL("../.env", import.meta.url)),
  quiet: true,
});

const readSeedFile = async (filename) =>
  JSON.parse(
    await readFile(
      fileURLToPath(new URL(`../seedData/${filename}`, import.meta.url)),
      "utf8",
    ),
  );

// Every file in seedData/questions holds the questions of one game.
const readQuestionFiles = async () => {
  const folder = fileURLToPath(new URL("../seedData/questions/", import.meta.url));
  const files = (await readdir(folder)).filter((f) => f.endsWith(".json")).sort();
  const questions = [];
  for (const file of files) {
    questions.push(...JSON.parse(await readFile(`${folder}${file}`, "utf8")));
  }
  return questions;
};

// Runs before any data is deleted so a bad seed file cannot wipe the database.
const validateSeedData = async ({
  teams,
  gameRounds,
  questions,
  attacks,
  defences,
}) => {
  for (const team of teams) {
    try {
      await new Team(team).validate();
    } catch (error) {
      throw new Error(`Team "${team.teamName}" is invalid: ${error.message}`);
    }
  }

  const questionsByCode = new Map();
  for (const question of questions) {
    if (questionsByCode.has(question.questionCode)) {
      throw new Error(`Duplicate question code "${question.questionCode}"`);
    }
    questionsByCode.set(question.questionCode, question);

    try {
      await new Question(question).validate();
    } catch (error) {
      throw new Error(
        `Question "${question.questionCode}" is invalid: ${error.message}`,
      );
    }
  }

  const attackNames = new Set(attacks.map((attack) => attack.attackName));
  for (const defence of defences) {
    if (!attackNames.has(defence.attack)) {
      throw new Error(
        `Defence "${defence.defenceName}" references unknown attack "${defence.attack}"`,
      );
    }
  }

  const assignedCodes = new Set();
  for (const round of gameRounds) {
    const { gameType } = round.gameConfig ?? {};

    if (round.roundType === "assessment" && !gameType) {
      throw new Error(`Round "${round.roundName}" has no gameConfig.gameType`);
    }
    if (round.attack && !attackNames.has(round.attack)) {
      throw new Error(
        `Round "${round.roundName}" references unknown attack "${round.attack}"`,
      );
    }

    for (const questionCode of round.questions) {
      const question = questionsByCode.get(questionCode);
      if (!question) {
        throw new Error(
          `Round "${round.roundName}" references unknown question code "${questionCode}"`,
        );
      }
      if (assignedCodes.has(questionCode)) {
        throw new Error(`Question "${questionCode}" is assigned to more than one round`);
      }
      assignedCodes.add(questionCode);
      if (
        round.roundType === "assessment" &&
        question.questionType !== gameType
      ) {
        throw new Error(
          `Question "${questionCode}" type "${question.questionType}" does not match round "${round.roundName}" game type "${gameType}"`,
        );
      }
    }

    try {
      await new GameRound({
        ...round,
        questions: [],
        attack: undefined,
      }).validate();
    } catch (error) {
      throw new Error(`Round "${round.roundName}" is invalid: ${error.message}`);
    }
  }

  for (const questionCode of questionsByCode.keys()) {
    if (!assignedCodes.has(questionCode)) {
      throw new Error(`Question "${questionCode}" is not used by any round`);
    }
  }
};

const runSeed = async () => {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to reset seed data in production");
  }
  if (process.env.SEED_DB !== "true") {
    throw new Error(
      "Seeding deletes existing data. Set SEED_DB=true to confirm",
    );
  }
  if (!process.env.MONGO_URI) {
    throw new Error("MONGO_URI must be set before seeding");
  }

  const [teams, gameRounds, questions, attacks, defences] = await Promise.all([
    readSeedFile("teams.json"),
    readSeedFile("gameRounds.json"),
    readQuestionFiles(),
    readSeedFile("attacks.json"),
    readSeedFile("defences.json"),
  ]);

  await validateSeedData({ teams, gameRounds, questions, attacks, defences });

  await mongoose.connect(process.env.MONGO_URI);
  try {
    await GameRound.deleteMany({});
    await RoundProgress.deleteMany({});
    await Defence.deleteMany({});
    await Question.deleteMany({});
    await Team.deleteMany({});
    await Attack.deleteMany({});

    const insertedAttacks = await Attack.insertMany(attacks);
    const attackIds = new Map(
      insertedAttacks.map((attack) => [attack.attackName, attack._id]),
    );

    const resolvedDefences = defences.map((defence) => {
      const attack = attackIds.get(defence.attack);
      if (!attack) {
        throw new Error(
          `Defence "${defence.defenceName}" references unknown attack "${defence.attack}"`,
        );
      }
      return { ...defence, attack };
    });
    const insertedDefences = await Defence.insertMany(resolvedDefences);

    const insertedQuestions = await Question.insertMany(questions);
    const questionIds = new Map(
      insertedQuestions.map((question) => [
        question.questionCode,
        question,
      ]),
    );

    const resolvedRounds = gameRounds.map((round) => {
      const questionReferences = round.questions.map((questionCode) => {
        const question = questionIds.get(questionCode);
        if (!question) {
          throw new Error(
            `Round "${round.roundName}" references unknown question code "${questionCode}"`,
          );
        }
        return question._id;
      });

      const resolvedRound = { ...round, questions: questionReferences };
      if (round.attack) {
        const attackId = attackIds.get(round.attack);
        if (!attackId) {
          throw new Error(
            `Round "${round.roundName}" references unknown attack "${round.attack}"`,
          );
        }
        resolvedRound.attack = attackId;
      }
      return resolvedRound;
    });
    const insertedRounds = await GameRound.insertMany(resolvedRounds);
    const insertedTeams = await Team.insertMany(teams);

    console.log("Seed complete. Inserted record IDs:");
    for (const [collection, records] of Object.entries({
      teams: insertedTeams,
      gameRounds: insertedRounds,
      questions: insertedQuestions,
      attacks: insertedAttacks,
      defences: insertedDefences,
    })) {
      console.log(
        `${collection}: ${records.map((record) => record._id).join(", ")}`,
      );
    }

    console.log("Test team credentials:");
    for (const team of teams) {
      console.log(`${team.teamName}: accessCode=${team.accessCode}`);
    }
  } finally {
    await mongoose.disconnect();
  }
};

runSeed().catch((error) => {
  console.error("Seed failed:", error);
  process.exitCode = 1;
});
