import mongoose from "mongoose";
import { randomInt } from "node:crypto";
import { isDeepStrictEqual } from "node:util";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import GameRound from "../models/gameRound.model.js";
import RoundProgress from "../models/roundProgress.model.js";
import Defence from "../models/defence.model.js";
import Question from "../models/question.model.js";
import Team from "../models/team.model.js";
import Attack from "../models/attack.model.js";
import { rollAttackFrequencyCounts } from "../utils/attackFrequency.js";
import {
  TURTLE_CORRECT_ANSWER_POINTS,
  TURTLE_WRONG_ANSWER_COOLDOWN_SECONDS,
  getTurtleCooldownSecondsRemaining,
  getTurtleWrongAnswerDeduction,
} from "../utils/turtleRules.js";

const shuffle = (items) => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

// Easy questions first, then the rest, each group in random order. With
// fixedOrder the round's own question order is kept (story rounds).
const buildQuestionOrder = async (questionIds, fixedOrder = false) => {
  const questions = await Question.find({
    _id: { $in: questionIds },
    isActive: true,
  })
    .select("difficulty")
    .lean();

  if (fixedOrder) {
    return questionIds.filter((id) =>
      questions.some((q) => q._id.equals(id)),
    );
  }

  return [
    ...shuffle(questions.filter((q) => q.difficulty === "easy")),
    ...shuffle(questions.filter((q) => q.difficulty !== "easy")),
  ].map((q) => q._id);
};

// True when the question at this 0-based index is a time-penalty question.
const isPenaltyQuestionAt = (attack, index) =>
  attack?.attackType === "time_penalty" &&
  Array.isArray(attack.configuration?.penaltyQuestions) &&
  attack.configuration.penaltyQuestions.includes(index + 1);

const TIMED_ATTACKS = ["blackout", "blur", "screen_shake"];
const CARD_PICK_COOLDOWN_MS = 2_000;
const BALLOON_SWITCH_DELAY_MS = 3_000;
const BALLOON_MAX_CLICKS_PER_SECOND = 1;

const getBalloonSwitchAvailableAt = (spawnedAt) => {
  const spawnedAtMs = new Date(spawnedAt).getTime();
  if (!Number.isFinite(spawnedAtMs)) {
    throw new ApiError(500, "Balloon spawn time is invalid");
  }
  return spawnedAtMs + BALLOON_SWITCH_DELAY_MS;
};

// Applies a defence's effect keys to an attack's configuration. Keys the
// defence does not set leave the attack unchanged.
const applyDefence = (config, defence = {}) => {
  const result = { ...config };
  if (typeof defence.buttonCount === "number") {
    result.buttonCount = defence.buttonCount;
  }
  if (typeof defence.decoyDelaySeconds === "number") {
    result.decoyDelaySeconds = defence.decoyDelaySeconds;
  }
  if (typeof defence.highlightCorrectButton === "boolean") {
    result.highlightCorrectButton = defence.highlightCorrectButton;
  }
  if (typeof defence.firstDelayBonus === "number") {
    result.delay = (result.delay ?? 0) + defence.firstDelayBonus;
  }
  if (typeof defence.durationMultiplier === "number") {
    result.duration *= defence.durationMultiplier;
  }
  if (typeof defence.occurrencesMultiplier === "number") {
    result.occurrences = Math.floor(
      result.occurrences * defence.occurrencesMultiplier,
    );
  }
  if (typeof defence.occurrences === "number") {
    result.occurrences = defence.occurrences;
  }
  return result;
};

// Only the fields the frontend needs for each attack type. Other attack
// types (such as time_penalty) keep their configuration private.
const toClientConfiguration = (attackType, config) => {
  if (attackType === "multiple_submit") {
    return {
      buttonCount: config.buttonCount,
      ...(config.decoyDelaySeconds && {
        decoyDelaySeconds: config.decoyDelaySeconds,
      }),
      ...(config.highlightCorrectButton === true && {
        highlightCorrectButton: true,
      }),
    };
  }
  if (TIMED_ATTACKS.includes(attackType)) {
    return { delay: config.delay, duration: config.duration };
  }
  return {};
};

// Random start offsets (seconds from round start) for a timed attack. Each
// occurrence gets its own slice of the round, so they never overlap.
const buildAttackSchedule = (attackType, config, roundDuration) => {
  if (!TIMED_ATTACKS.includes(attackType) || !(config.occurrences > 0)) {
    return [];
  }
  const firstStart = config.delay ?? 0;
  const slot = (roundDuration - firstStart) / config.occurrences;
  const room = Math.max(slot - config.duration, 0);
  return Array.from({ length: config.occurrences }, (_, i) =>
    Math.round(firstStart + i * slot + Math.random() * room),
  );
};

const getSharedAttackFrequencyRolls = async (round) => {
  const attackType = round.attack?.attackType;
  const existingRolls = round.attackFrequencyRolls?.[attackType];
  if (existingRolls) {
    return existingRolls;
  }

  const newRolls = rollAttackFrequencyCounts(attackType);
  if (!newRolls) {
    return null;
  }

  const path = `attackFrequencyRolls.${attackType}`;
  await GameRound.updateOne(
    { _id: round._id, [path]: { $exists: false } },
    { $set: { [path]: newRolls } },
  );

  const updatedRound = await GameRound.findById(round._id)
    .select("attackFrequencyRolls")
    .lean();
  const storedRolls = updatedRound?.attackFrequencyRolls?.[attackType];
  if (!storedRolls) {
    throw new ApiError(500, "Unable to initialize shared attack frequencies");
  }

  return storedRolls;
};

// Progress as sent to the frontend. The question order and the game state
// (hidden card faces) stay on the server.
const toClientProgress = (progress) => {
  const { questionOrder, gameState, ...rest } = progress.toObject();
  return rest;
};

const CARD_TYPES = ["cat", "rock", "lion"];
const CARD_NO_PAYOUT_CHANCE = 0.15;
const CARD_RISK_LEVELS = [
  { minimumTurn: 0, label: "Warm-up", multiplier: 1 },
  { minimumTurn: 10, label: "Rising stakes", multiplier: 2 },
  { minimumTurn: 20, label: "High stakes", multiplier: 3 },
  { minimumTurn: 30, label: "Peak stakes", multiplier: 5 },
];

// Hidden faces for one turn of the card game. The opening turns are all
// cats; after that every card is independent, so any mix is possible.
const drawCards = (turn, gameConfig) =>
  turn < (gameConfig.guaranteedCatTurns ?? 0)
    ? ["cat", "cat", "cat"]
    : Array.from({ length: 3 }, () => CARD_TYPES[randomInt(CARD_TYPES.length)]);

const drawCardHand = (turn, gameConfig) => ({
  cards: drawCards(turn, gameConfig),
  noPayout:
    turn >= (gameConfig.guaranteedCatTurns ?? 0) &&
    randomInt(100) < CARD_NO_PAYOUT_CHANCE * 100,
});

const getCardRisk = (turn) =>
  CARD_RISK_LEVELS.reduce(
    (risk, level) => (turn >= level.minimumTurn ? level : risk),
    CARD_RISK_LEVELS[0],
  );

const getCardValues = (gameConfig, turn, noPayout) => {
  const multiplier = getCardRisk(turn).multiplier;
  return Object.fromEntries(
    Object.entries(gameConfig.cardValues ?? {}).map(([card, value]) => [
      card,
      noPayout ? 0 : value * multiplier,
    ]),
  );
};

const startRound = asyncHandler(async (req, res) => {
  const { roundId } = req.params;
  const teamId = req.team?._id;

  if (!mongoose.Types.ObjectId.isValid(roundId)) {
    throw new ApiError(400, "A valid round ID is required");
  }
  if (!teamId) {
    throw new ApiError(401, "Team authentication is required");
  }

  const round = await GameRound.findById(roundId);
  if (!round) {
    throw new ApiError(404, "Round not found");
  }

  if (round.status !== "active") {
    throw new ApiError(409, "Round is not active");
  }

  // Balloon rounds have no question list; balloons are dealt by the server.
  const isBalloonRound = round.gameConfig?.gameType === "balloon_burst";

  if (round.roundType === "assessment") {
    if (!isBalloonRound && !round.questions?.length) {
      throw new ApiError(400, "Assessment round has no questions");
    }
  } else if (round.roundType === "credit_earning") {
    if (round.gameConfig == null) {
      throw new ApiError(
        500,
        "Credit-earning round is missing its game configuration",
      );
    }
  } else {
    throw new ApiError(400, "Unsupported round type");
  }

  let attack;
  let defenceOptions = [];
  if (round.attackEnabled && round.attack) {
    await round.populate({
      path: "attack",
      select: "attackName attackType description configuration",
    });

    if (round.attack) {
      defenceOptions = await Defence.find({
        attack: round.attack._id,
        isActive: true,
      }).select("defenceName level cost description");
    }
  }

  let progress = await RoundProgress.findOne({
    team: teamId,
    round: round._id,
  });
  if (progress?.status === "completed") {
    throw new ApiError(409, "This team has already completed the round");
  }

  const team = await Team.findById(teamId).select("teamName points");
  if (!team) {
    throw new ApiError(404, "Team not found");
  }

  // A team that can afford the cheapest defence must buy one before starting.
  // Teams that cannot afford any defence (including zero points) may start without.
  if (defenceOptions.length && !progress?.selectedDefence) {
    const cheapestCost = Math.min(...defenceOptions.map((d) => d.cost));
    if (team.points >= cheapestCost) {
      throw new ApiError(409, "Buy a defence before starting this round");
    }
  }

  if (!progress) {
    progress = await RoundProgress.create({
      team: teamId,
      round: round._id,
      teamName: team.teamName,
      roundName: round.roundName,
      status: "in_progress",
    });
  } else {
    if (progress.status === "not_started") {
      progress.status = "in_progress";
    } else if (progress.status !== "in_progress") {
      throw new ApiError(409, "Round progress has an invalid status");
    }

    progress.teamName = team.teamName;
    progress.roundName = round.roundName;
    if (progress.isModified()) {
      await progress.save();
    }
  }

  // The team's purchased defence changes the attack it will face.
  const selectedDefence = progress.selectedDefence
    ? await Defence.findById(progress.selectedDefence).select("configuration level")
    : null;
  const baseAttackConfiguration = { ...(round.attack?.configuration ?? {}) };
  let defenceConfiguration = { ...(selectedDefence?.configuration ?? {}) };
  if (round.attack?.attackType === "multiple_submit") {
    baseAttackConfiguration.buttonCount = 10;
    if (selectedDefence?.level === "basic") {
      defenceConfiguration.buttonCount = 5;
    } else if (selectedDefence?.level === "advanced") {
      delete defenceConfiguration.buttonCount;
      defenceConfiguration.highlightCorrectButton = true;
    } else if (selectedDefence?.level === "premium") {
      defenceConfiguration.buttonCount = 1;
    }
  }
  const effectiveConfiguration = applyDefence(
    baseAttackConfiguration,
    defenceConfiguration,
  );
  const sharedFrequencyRolls = await getSharedAttackFrequencyRolls(round);
  if (sharedFrequencyRolls) {
    const defenceTier = selectedDefence?.level ?? "none";
    const occurrences = sharedFrequencyRolls[defenceTier];
    if (!Number.isInteger(occurrences) || occurrences < 0) {
      throw new ApiError(500, "Shared attack frequency is invalid");
    }
    effectiveConfiguration.occurrences = occurrences;
  }

  if (round.roundType === "credit_earning" && !progress.gameState) {
    // Only sets the first turn if still empty, so a double start cannot redraw.
    progress =
      (await RoundProgress.findOneAndUpdate(
        { _id: progress._id, gameState: null },
        {
          $set: {
            gameState: { turn: 0, ...drawCardHand(0, round.gameConfig) },
          },
        },
        { new: true },
      )) ?? (await RoundProgress.findById(progress._id));
  }

  if (isBalloonRound && !progress.gameState) {
    // No balloon is dealt yet; the first one comes after the demo. Only sets
    // this once, so a double start cannot reshuffle the attack schedule.
    progress =
      (await RoundProgress.findOneAndUpdate(
        { _id: progress._id, gameState: null },
        {
          $set: {
            gameState: { turn: 0, color: null, spawnedAt: null },
            attackSchedule: buildAttackSchedule(
              round.attack?.attackType,
              effectiveConfiguration,
              round.duration,
            ),
          },
        },
        { new: true },
      )) ?? (await RoundProgress.findById(progress._id));
  }

  if (round.roundType === "assessment" && !isBalloonRound) {
    if (!progress.questionOrder.length) {
      const questionOrder = await buildQuestionOrder(
        round.questions,
        round.gameConfig?.fixedOrder === true,
      );
      if (!questionOrder.length) {
        throw new ApiError(400, "Assessment round has no active questions");
      }
      // Only sets the order if still empty, so a double start cannot reshuffle.
      progress =
        (await RoundProgress.findOneAndUpdate(
          { _id: progress._id, "questionOrder.0": { $exists: false } },
          {
            $set: {
              questionOrder,
              attackSchedule: buildAttackSchedule(
                round.attack?.attackType,
                effectiveConfiguration,
                round.duration,
              ),
            },
          },
          { new: true },
        )) ?? (await RoundProgress.findById(progress._id));
    }
  }

  if (round.attack?.attackType) {
    const { _id, attackName, attackType, description } = round.attack;
    attack = {
      _id,
      attackName,
      attackType,
      description,
      configuration: toClientConfiguration(attackType, effectiveConfiguration),
    };
  }

  res.status(200).json(
    new ApiResponse(
      200,
      {
        round: {
          _id: round._id,
          roundNumber: round.roundNumber,
          roundName: round.roundName,
          roundType: round.roundType,
          roundDescription: round.roundDescription,
          duration: round.duration,
          gameConfig: round.gameConfig,
        },
        progress: toClientProgress(progress),
        ...(attack && {
          attack,
          attackSchedule: progress.attackSchedule,
          defenceOptions,
        }),
      },
      "Round started successfully",
    ),
  );
});

const submitAnswer = asyncHandler(async (req, res) => {
  const { roundId } = req.params;
  const teamId = req.team?._id;
  const { questionCode, answer } = req.body ?? {};

  if (!mongoose.Types.ObjectId.isValid(roundId)) {
    throw new ApiError(400, "A valid round ID is required");
  }
  if (!teamId) {
    throw new ApiError(401, "Team authentication is required");
  }
  if (
    typeof questionCode !== "string" ||
    !questionCode.trim() ||
    !req.body ||
    !Object.prototype.hasOwnProperty.call(req.body, "answer")
  ) {
    throw new ApiError(400, "A valid question code and answer are required");
  }

  const session = await mongoose.startSession();
  let result;

  try {
    await session.withTransaction(async () => {
      const round = await GameRound.findById(roundId).session(session);
      if (!round) {
        throw new ApiError(404, "Round not found");
      }
      if (round.status !== "active") {
        throw new ApiError(409, "Round is not active");
      }
      if (round.roundType !== "assessment") {
        throw new ApiError(
          400,
          "Answers can only be submitted for assessment rounds",
        );
      }

      const attack =
        round.attackEnabled && round.attack
          ? await Attack.findById(round.attack).session(session)
          : null;

      const progress = await RoundProgress.findOne({
        team: teamId,
        round: round._id,
      }).session(session);

      if (!progress || progress.status !== "in_progress") {
        throw new ApiError(409, "Round is not in progress for this team");
      }
      if (!progress.startedAt) {
        throw new ApiError(409, "Play has not started");
      }
      if (
        !progress.startedAt ||
        !Number.isFinite(progress.startedAt.getTime()) ||
        !Number.isFinite(round.duration)
      ) {
        throw new ApiError(500, "Round timer is not configured correctly");
      }
      const elapsedSeconds =
        (Date.now() - progress.startedAt.getTime()) / 1000 +
        progress.penaltySeconds;
      if (elapsedSeconds >= round.duration) {
        throw new ApiError(409, "Round time has expired");
      }

      const questionIndex = progress.currentQuestionIndex;
      const expectedQuestionId = progress.questionOrder[questionIndex];
      if (!expectedQuestionId) {
        throw new ApiError(
          409,
          "Submitted question is not the current question",
        );
      }

      const question = await Question.findById(expectedQuestionId)
        .select("+answerKey")
        .session(session);
      if (!question) {
        throw new ApiError(404, "Question not found");
      }
      if (question.questionCode !== questionCode.trim()) {
        throw new ApiError(
          409,
          "Submitted question is not the current question",
        );
      }
      if (progress.completedQuestions.some((id) => id.equals(question._id))) {
        throw new ApiError(409, "This question has already been completed");
      }

      if (question.questionType === "turtle_family") {
        const cooldownSecondsRemaining = getTurtleCooldownSecondsRemaining(
          progress.turtleAnswerCooldownUntil,
        );
        if (cooldownSecondsRemaining > 0) {
          result = {
            correct: false,
            cooldownActive: true,
            cooldownUntil: progress.turtleAnswerCooldownUntil,
            cooldownSecondsRemaining,
          };
          return;
        }
      }

      let isCorrectAnswer;
      switch (question.questionType) {
        case "bodmas":
          isCorrectAnswer =
            typeof answer === "number" &&
            Number.isFinite(answer) &&
            typeof question.answerKey === "number" &&
            Number.isFinite(question.answerKey) &&
            answer === question.answerKey;
          break;
        case "missing_letters":
        case "turtle_family":
          isCorrectAnswer =
            typeof answer === "string" &&
            typeof question.answerKey === "string" &&
            answer.trim().toLowerCase() ===
              question.answerKey.trim().toLowerCase();
          break;
        case "sudoku": {
          const validAnswerGrid =
            Array.isArray(answer) &&
            answer.length === 4 &&
            answer.every(
              (row) =>
                Array.isArray(row) &&
                row.length === 4 &&
                row.every(
                  (value) =>
                    typeof value === "number" && Number.isFinite(value),
                ),
            );
          const validAnswerKeyGrid =
            Array.isArray(question.answerKey) &&
            question.answerKey.length === 4 &&
            question.answerKey.every(
              (row) =>
                Array.isArray(row) &&
                row.length === 4 &&
                row.every(
                  (value) =>
                    typeof value === "number" && Number.isFinite(value),
                ),
            );

          isCorrectAnswer =
            validAnswerGrid &&
            validAnswerKeyGrid &&
            isDeepStrictEqual(answer, question.answerKey);
          break;
        }
        default:
          throw new ApiError(400, "Unsupported question type");
      }

      if (!isCorrectAnswer) {
        result = { correct: false };

        // Multiple-choice rounds cost points for every wrong pick, so the
        // options cannot simply be tried one after another. Never below zero.
        if (question.questionType === "turtle_family") {
          const cooldownUntil = new Date(
            Date.now() + TURTLE_WRONG_ANSWER_COOLDOWN_SECONDS * 1000,
          );
          const cooldownProgress = await RoundProgress.findOneAndUpdate(
            { _id: progress._id },
            { $set: { turtleAnswerCooldownUntil: cooldownUntil } },
            { new: true, session },
          );
          if (!cooldownProgress) {
            throw new ApiError(409, "Unable to apply answer cooldown");
          }

          const team = await Team.findById(teamId)
            .select("points")
            .session(session);
          if (!team) {
            throw new ApiError(404, "Team not found");
          }
          const pointsDeducted = getTurtleWrongAnswerDeduction(team.points);
          let teamPoints = team.points;
          if (pointsDeducted > 0) {
            const updatedTeam = await Team.findByIdAndUpdate(
              teamId,
              { $inc: { points: -pointsDeducted } },
              { new: true, session },
            );
            teamPoints = updatedTeam.points;
            const roundDeduction = Math.min(pointsDeducted, progress.pointsEarned);
            if (roundDeduction > 0) {
              await RoundProgress.updateOne(
                { _id: progress._id },
                { $inc: { pointsEarned: -roundDeduction } },
                { session },
              );
            }
          }
          result = {
            correct: false,
            pointsDeducted,
            teamPoints,
            cooldownUntil,
            cooldownSecondsRemaining: TURTLE_WRONG_ANSWER_COOLDOWN_SECONDS,
          };
        }

        // The first wrong answer on a penalty question costs time, once.
        if (
          isPenaltyQuestionAt(attack, questionIndex) &&
          !progress.penalizedQuestions.some((id) => id.equals(question._id))
        ) {
          let penaltySeconds = attack.configuration?.penaltySeconds;
          if (progress.selectedDefence) {
            const defence = await Defence.findById(
              progress.selectedDefence,
            ).session(session);
            if (typeof defence?.configuration?.penaltySeconds === "number") {
              penaltySeconds = defence.configuration.penaltySeconds;
            }
          }

          if (Number.isFinite(penaltySeconds) && penaltySeconds > 0) {
            const penalizedProgress = await RoundProgress.findOneAndUpdate(
              { _id: progress._id, penalizedQuestions: { $ne: question._id } },
              {
                $inc: { penaltySeconds },
                $addToSet: { penalizedQuestions: question._id },
              },
              { new: true, session },
            );
            if (penalizedProgress) {
              result = {
                correct: false,
                penaltyApplied: penaltySeconds,
                totalPenaltySeconds: penalizedProgress.penaltySeconds,
              };
            }
          }
        }
        return;
      }

      const nextQuestionIndex = questionIndex + 1;
      const roundCompleted = nextQuestionIndex >= progress.questionOrder.length;
      const pointsAwarded =
        question.questionType === "turtle_family"
          ? TURTLE_CORRECT_ANSWER_POINTS
          : question.points;
      const progressUpdate = {
        $inc: {
          currentQuestionIndex: 1,
          pointsEarned: pointsAwarded,
        },
        $addToSet: { completedQuestions: question._id },
      };

      if (roundCompleted) {
        progressUpdate.$set = {
          status: "completed",
          completedAt: new Date(),
        };
      }

      const updatedProgress = await RoundProgress.findOneAndUpdate(
        {
          _id: progress._id,
          team: teamId,
          round: round._id,
          status: "in_progress",
          currentQuestionIndex: questionIndex,
          completedQuestions: { $ne: question._id },
        },
        progressUpdate,
        { new: true, session, runValidators: true },
      );

      if (!updatedProgress) {
        throw new ApiError(409, "Question submission was already processed");
      }

      const updatedTeam = await Team.findByIdAndUpdate(
        teamId,
        { $inc: { points: pointsAwarded } },
        { new: true, session },
      );
      if (!updatedTeam) {
        throw new ApiError(404, "Team not found");
      }

      let nextQuestion;
      if (!roundCompleted) {
        nextQuestion = await Question.findById(
          progress.questionOrder[nextQuestionIndex],
        )
          .select("questionCode questionType questionData points")
          .session(session);
        if (!nextQuestion) {
          throw new ApiError(404, "Next question not found");
        }
      }

      result = {
        correct: true,
        pointsAwarded,
        teamPoints: updatedTeam.points,
        progress: toClientProgress(updatedProgress),
        roundCompleted,
        ...(nextQuestion && {
          nextQuestion: {
            ...nextQuestion.toObject(),
            isPenaltyQuestion: isPenaltyQuestionAt(attack, nextQuestionIndex),
          },
        }),
      };
    });
  } finally {
    await session.endSession();
  }

  const message = result.correct
    ? "Answer submitted successfully"
    : "Incorrect answer";
  return res.status(200).json(new ApiResponse(200, result, message));
});

// Moves a stuck team past the current Missing Letters word. No points are
// awarded and the last word cannot be skipped, so a team never skips out of
// the round. The 30 second wait is enforced by the client only.
const skipQuestion = asyncHandler(async (req, res) => {
  const { roundId } = req.params;
  const teamId = req.team?._id;
  const { questionCode } = req.body ?? {};

  if (!mongoose.Types.ObjectId.isValid(roundId)) {
    throw new ApiError(400, "A valid round ID is required");
  }
  if (!teamId) {
    throw new ApiError(401, "Team authentication is required");
  }
  if (typeof questionCode !== "string" || !questionCode.trim()) {
    throw new ApiError(400, "A valid question code is required");
  }

  const round = await GameRound.findById(roundId);
  if (!round || round.status !== "active") {
    throw new ApiError(409, "Round is not active");
  }

  const progress = await RoundProgress.findOne({ team: teamId, round: round._id });
  if (!progress || progress.status !== "in_progress" || !progress.startedAt) {
    throw new ApiError(409, "Round is not in progress for this team");
  }
  const elapsedSeconds =
    (Date.now() - progress.startedAt.getTime()) / 1000 + progress.penaltySeconds;
  if (elapsedSeconds >= round.duration) {
    throw new ApiError(409, "Round time has expired");
  }

  const questionIndex = progress.currentQuestionIndex;
  const nextQuestionIndex = questionIndex + 1;
  const currentQuestion = await Question.findById(
    progress.questionOrder[questionIndex],
  ).select("questionCode questionType");
  if (
    !currentQuestion ||
    currentQuestion.questionCode !== questionCode.trim() ||
    currentQuestion.questionType !== "missing_letters"
  ) {
    throw new ApiError(409, "This question cannot be skipped");
  }
  if (nextQuestionIndex >= progress.questionOrder.length) {
    throw new ApiError(409, "The last word cannot be skipped");
  }

  const updated = await RoundProgress.findOneAndUpdate(
    { _id: progress._id, status: "in_progress", currentQuestionIndex: questionIndex },
    { $inc: { currentQuestionIndex: 1 } },
    { new: true },
  );
  if (!updated) {
    throw new ApiError(409, "Question was already processed");
  }

  const nextQuestion = await Question.findById(
    progress.questionOrder[nextQuestionIndex],
  ).select("questionCode questionType questionData points");
  const attack =
    round.attackEnabled && round.attack ? await Attack.findById(round.attack) : null;

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        nextQuestion: {
          ...nextQuestion.toObject(),
          isPenaltyQuestion: isPenaltyQuestionAt(attack, nextQuestionIndex),
        },
      },
      "Question skipped",
    ),
  );
});

const completeRound = asyncHandler(async (req, res) => {
  const { roundId } = req.params;
  const teamId = req.team?._id;

  if (!mongoose.Types.ObjectId.isValid(roundId)) {
    throw new ApiError(400, "A valid round ID is required");
  }
  if (!teamId) {
    throw new ApiError(401, "Team authentication is required");
  }
  if (!mongoose.Types.ObjectId.isValid(teamId)) {
    throw new ApiError(400, "A valid team ID is required");
  }

  const round = await GameRound.findById(roundId);
  if (!round) {
    throw new ApiError(404, "Round not found");
  }
  if (round.status !== "active") {
    throw new ApiError(409, "Round is not active");
  }
  if (
    round.roundType !== "assessment" &&
    round.roundType !== "credit_earning"
  ) {
    throw new ApiError(400, "Unsupported round type");
  }

  const progress = await RoundProgress.findOne({
    team: teamId,
    round: round._id,
  });
  if (!progress) {
    throw new ApiError(404, "Round progress not found");
  }
  if (progress.status === "completed") {
    return res
      .status(200)
      .json(
        new ApiResponse(
          200,
          { progress: toClientProgress(progress) },
          "Round is already completed",
        ),
      );
  }
  if (progress.status !== "in_progress") {
    throw new ApiError(409, "Round is not in progress for this team");
  }
  if (round.roundType === "assessment") {
    if (!progress.startedAt) {
      throw new ApiError(409, "Play has not started");
    }
    if (
      !progress.startedAt ||
      !Number.isFinite(progress.startedAt.getTime()) ||
      !Number.isFinite(round.duration) ||
      round.duration < 0
    ) {
      throw new ApiError(500, "Round timer is not configured correctly");
    }

    const elapsedSeconds =
      (Date.now() - progress.startedAt.getTime()) / 1000 +
      progress.penaltySeconds;
    if (elapsedSeconds < round.duration) {
      throw new ApiError(409, "Round time has not expired");
    }
  }

  const completedProgress = await RoundProgress.findOneAndUpdate(
    {
      _id: progress._id,
      team: teamId,
      round: round._id,
      status: "in_progress",
    },
    {
      $set: {
        status: "completed",
        completedAt: new Date(),
      },
    },
    { new: true, runValidators: true },
  );

  if (!completedProgress) {
    const latestProgress = await RoundProgress.findOne({
      team: teamId,
      round: round._id,
    });
    if (latestProgress?.status === "completed") {
      return res
        .status(200)
        .json(
          new ApiResponse(
            200,
            { progress: toClientProgress(latestProgress) },
            "Round is already completed",
          ),
        );
    }
    throw new ApiError(409, "Round progress has changed");
  }

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { progress: toClientProgress(completedProgress) },
        "Round completed successfully",
      ),
    );
});

// Lists the defences a team can buy for a round's attack, with its balance.
const getDefenceOptions = asyncHandler(async (req, res) => {
  const { roundId } = req.params;
  const teamId = req.team?._id;

  if (!mongoose.Types.ObjectId.isValid(roundId)) {
    throw new ApiError(400, "A valid round ID is required");
  }
  if (!teamId) {
    throw new ApiError(401, "Team authentication is required");
  }

  const round = await GameRound.findById(roundId).select(
    "roundName attackEnabled attack",
  );
  if (!round) {
    throw new ApiError(404, "Round not found");
  }
  if (!round.attackEnabled || !round.attack) {
    throw new ApiError(400, "This round has no attack to defend against");
  }

  const [team, defences, progress] = await Promise.all([
    Team.findById(teamId).select("points"),
    Defence.find({ attack: round.attack, isActive: true })
      .select("defenceName level cost description")
      .sort({ cost: 1 }),
    RoundProgress.findOne({ team: teamId, round: round._id })
      .select("selectedDefence")
      .populate({ path: "selectedDefence", select: "defenceName level cost" }),
  ]);
  if (!team) {
    throw new ApiError(404, "Team not found");
  }

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        teamPoints: team.points,
        defences,
        selectedDefence: progress?.selectedDefence ?? null,
      },
      "Defence options fetched successfully",
    ),
  );
});

// Buys one defence level for a round. Deducts the cost and records the
// purchase on the team's RoundProgress in a single transaction.
const purchaseDefence = asyncHandler(async (req, res) => {
  const { roundId } = req.params;
  const teamId = req.team?._id;
  const { level } = req.body ?? {};

  if (!mongoose.Types.ObjectId.isValid(roundId)) {
    throw new ApiError(400, "A valid round ID is required");
  }
  if (!teamId) {
    throw new ApiError(401, "Team authentication is required");
  }
  if (!["basic", "advanced", "premium"].includes(level)) {
    throw new ApiError(400, "Level must be basic, advanced or premium");
  }

  const session = await mongoose.startSession();
  let result;

  try {
    await session.withTransaction(async () => {
      const round = await GameRound.findById(roundId).session(session);
      if (!round) {
        throw new ApiError(404, "Round not found");
      }
      if (round.status === "completed") {
        throw new ApiError(409, "Round is completed");
      }
      if (!round.attackEnabled || !round.attack) {
        throw new ApiError(400, "This round has no attack to defend against");
      }

      const teamSnapshot = await Team.findById(teamId)
        .select("teamName")
        .session(session);
      if (!teamSnapshot) {
        throw new ApiError(404, "Team not found");
      }

      const defence = await Defence.findOne({
        attack: round.attack,
        level,
        isActive: true,
      }).session(session);
      if (!defence) {
        throw new ApiError(404, "Defence not found");
      }

      // Records the purchase first. It only matches a round the team has not
      // started and has no defence for; otherwise the unique team+round index
      // rejects the upsert, so a second purchase can never deduct points.
      try {
        await RoundProgress.findOneAndUpdate(
          {
            team: teamId,
            round: round._id,
            status: "not_started",
            selectedDefence: null,
          },
          {
            $set: {
              selectedDefence: defence._id,
              teamName: teamSnapshot.teamName,
              roundName: round.roundName,
            },
          },
          { upsert: true, new: true, session, setDefaultsOnInsert: true },
        );
      } catch (error) {
        if (error.code === 11000) {
          throw new ApiError(
            409,
            "A defence was already bought, or the round has already started",
          );
        }
        throw error;
      }

      // Conditional update so the balance can never go negative.
      const team = await Team.findOneAndUpdate(
        { _id: teamId, points: { $gte: defence.cost } },
        { $inc: { points: -defence.cost } },
        { new: true, session },
      );
      if (!team) {
        throw new ApiError(409, "Not enough points to buy this defence");
      }

      result = {
        defence: {
          _id: defence._id,
          defenceName: defence.defenceName,
          level: defence.level,
          cost: defence.cost,
          description: defence.description,
        },
        teamPoints: team.points,
      };
    });
  } finally {
    await session.endSession();
  }

  return res
    .status(200)
    .json(new ApiResponse(200, result, "Defence purchased successfully"));
});

// Card game: the team picks one of three face-down cards. The server reveals
// all three, applies the points of the picked card and deals the next turn.
const pickCard = asyncHandler(async (req, res) => {
  const { roundId } = req.params;
  const teamId = req.team?._id;
  const { cardIndex, turn } = req.body ?? {};

  if (!mongoose.Types.ObjectId.isValid(roundId)) {
    throw new ApiError(400, "A valid round ID is required");
  }
  if (!teamId) {
    throw new ApiError(401, "Team authentication is required");
  }
  if (
    !Number.isInteger(cardIndex) ||
    cardIndex < 0 ||
    cardIndex > 2 ||
    !Number.isInteger(turn) ||
    turn < 0
  ) {
    throw new ApiError(400, "A card index (0 to 2) and a turn number are required");
  }

  const session = await mongoose.startSession();
  let result;

  try {
    await session.withTransaction(async () => {
      const round = await GameRound.findById(roundId).session(session);
      if (!round) {
        throw new ApiError(404, "Round not found");
      }
      if (round.status !== "active") {
        throw new ApiError(409, "Round is not active");
      }
      if (
        round.roundType !== "credit_earning" ||
        round.gameConfig?.gameType !== "card_gamble"
      ) {
        throw new ApiError(400, "This round is not a card game");
      }

      const progress = await RoundProgress.findOne({
        team: teamId,
        round: round._id,
      }).session(session);
      if (!progress || progress.status !== "in_progress") {
        throw new ApiError(409, "Round is not in progress for this team");
      }
      if (!progress.startedAt) {
        throw new ApiError(409, "Play has not started");
      }
      if (
        !progress.startedAt ||
        !Number.isFinite(progress.startedAt.getTime()) ||
        !Number.isFinite(round.duration)
      ) {
        throw new ApiError(500, "Round timer is not configured correctly");
      }
      if ((Date.now() - progress.startedAt.getTime()) / 1000 >= round.duration) {
        throw new ApiError(409, "Round time has expired");
      }

      const state = progress.gameState;
      if (!state || state.turn !== turn) {
        throw new ApiError(409, "This turn has already been played");
      }

      const now = Date.now();
      if (state.nextPickAvailableAt != null) {
        const nextPickAvailableAt = new Date(
          state.nextPickAvailableAt,
        ).getTime();
        if (!Number.isFinite(nextPickAvailableAt)) {
          throw new ApiError(500, "Card pick cooldown is invalid");
        }
        if (now < nextPickAvailableAt) {
          throw new ApiError(409, "Wait before picking the next card");
        }
      }

      const picked = state.cards[cardIndex];
      const baseValue = round.gameConfig.cardValues?.[picked];
      if (!Number.isFinite(baseValue)) {
        throw new ApiError(500, "Card values are not configured correctly");
      }
      const cardValues = getCardValues(
        round.gameConfig,
        turn,
        state.noPayout === true,
      );
      const value = cardValues[picked];
      if (!Number.isFinite(value)) {
        throw new ApiError(500, "Card values are not configured correctly");
      }

      const team = await Team.findById(teamId).select("points").session(session);
      if (!team) {
        throw new ApiError(404, "Team not found");
      }
      // Points never go below zero, for the team or for this round.
      const pointsChange = Math.max(
        value,
        -Math.min(team.points, progress.pointsEarned),
      );

      const nextTurn = turn + 1;
      const nextPickAvailableAt = new Date(now + CARD_PICK_COOLDOWN_MS);
      const nextHand = drawCardHand(nextTurn, round.gameConfig);
      const risk = getCardRisk(turn);
      const nextRisk = getCardRisk(nextTurn);
      const updatedProgress = await RoundProgress.findOneAndUpdate(
        {
          _id: progress._id,
          team: teamId,
          status: "in_progress",
          "gameState.turn": turn,
        },
        {
          $inc: { pointsEarned: pointsChange },
          $set: {
            gameState: {
              turn: nextTurn,
              ...nextHand,
              nextPickAvailableAt,
            },
          },
        },
        { new: true, session, runValidators: true },
      );
      if (!updatedProgress) {
        throw new ApiError(409, "This turn has already been played");
      }

      const updatedTeam = await Team.findByIdAndUpdate(
        teamId,
        { $inc: { points: pointsChange } },
        { new: true, session },
      );

      result = {
        cards: state.cards,
        cardValues,
        pickedIndex: cardIndex,
        picked,
        pointsChange,
        noPayoutHand: state.noPayout === true,
        riskLevel: risk.label,
        riskMultiplier: risk.multiplier,
        teamPoints: updatedTeam.points,
        roundPointsEarned: updatedProgress.pointsEarned,
        nextTurn,
        nextRiskLevel: nextRisk.label,
        nextRiskMultiplier: nextRisk.multiplier,
        cardPickAvailableAt: nextPickAvailableAt,
      };
    });
  } finally {
    await session.endSession();
  }

  return res
    .status(200)
    .json(new ApiResponse(200, result, "Card picked successfully"));
});

// Balloon round. The first call deals the first balloon. Every later call is
// the Next button: it banks the clicks for the current balloon (0 if it
// burst) and deals the next one. A balloon bursts on its colour's burst click,
// so any click count at or above that is a burst.
const nextBalloon = asyncHandler(async (req, res) => {
  const { roundId } = req.params;
  const teamId = req.team?._id;
  const { turn, clicks } = req.body ?? {};

  if (!mongoose.Types.ObjectId.isValid(roundId)) {
    throw new ApiError(400, "A valid round ID is required");
  }
  if (!teamId) {
    throw new ApiError(401, "Team authentication is required");
  }

  const session = await mongoose.startSession();
  let result;

  try {
    await session.withTransaction(async () => {
      const round = await GameRound.findById(roundId).session(session);
      if (!round) {
        throw new ApiError(404, "Round not found");
      }
      if (round.status !== "active") {
        throw new ApiError(409, "Round is not active");
      }
      if (round.gameConfig?.gameType !== "balloon_burst") {
        throw new ApiError(400, "This round is not a balloon round");
      }

      const progress = await RoundProgress.findOne({
        team: teamId,
        round: round._id,
      }).session(session);
      if (!progress || progress.status !== "in_progress") {
        throw new ApiError(409, "Round is not in progress for this team");
      }
      if (!progress.startedAt) {
        throw new ApiError(409, "Play has not started");
      }
      if (
        !progress.startedAt ||
        !Number.isFinite(progress.startedAt.getTime()) ||
        !Number.isFinite(round.duration)
      ) {
        throw new ApiError(500, "Round timer is not configured correctly");
      }
      if ((Date.now() - progress.startedAt.getTime()) / 1000 >= round.duration) {
        throw new ApiError(409, "Round time has expired");
      }

      const state = progress.gameState;
      const { balloonTypes, maxClicksPerSecond } = round.gameConfig;
      const colors = Object.keys(balloonTypes ?? {});
      if (!state || !colors.length || !Number.isFinite(maxClicksPerSecond)) {
        throw new ApiError(409, "Balloon round is not set up correctly");
      }
      const dealBalloon = () => ({
        color: colors[randomInt(colors.length)],
        spawnedAt: new Date(),
      });

      // First balloon of the round.
      if (state.color === null) {
        const first = dealBalloon();
        const updated = await RoundProgress.findOneAndUpdate(
          {
            _id: progress._id,
            status: "in_progress",
            "gameState.turn": 0,
            "gameState.color": null,
          },
          { $set: { gameState: { turn: 0, ...first } } },
          { new: true, session },
        );
        if (!updated) {
          throw new ApiError(409, "The first balloon was already dealt");
        }
        result = {
          balloon: { turn: 0, color: first.color },
          switchAvailableAt: getBalloonSwitchAvailableAt(first.spawnedAt),
        };
        return;
      }

      if (turn !== state.turn || !Number.isInteger(clicks) || clicks < 0) {
        throw new ApiError(
          409,
          "A click count for the current balloon is required",
        );
      }

      const now = Date.now();
      const switchAvailableAt = getBalloonSwitchAvailableAt(state.spawnedAt);
      if (now < switchAvailableAt) {
        throw new ApiError(409, "Wait before switching to the next balloon");
      }

      const burstClicks = balloonTypes[state.color]?.burstClicks;
      if (!Number.isInteger(burstClicks) || burstClicks < 1) {
        throw new ApiError(500, "Balloon burst click is not configured");
      }
      const elapsedSeconds = (now - new Date(state.spawnedAt).getTime()) / 1000;
      const maxAllowedClicks =
        1 +
        Math.floor(
          Math.max(0, elapsedSeconds) *
            Math.min(maxClicksPerSecond, BALLOON_MAX_CLICKS_PER_SECOND),
        );
      if (clicks > maxAllowedClicks) {
        throw new ApiError(409, "Balloon clicks are limited to one per second");
      }
      const burst = clicks >= burstClicks;
      const pointsBanked = burst
        ? 0
        : Math.min(clicks, maxAllowedClicks);

      const next = dealBalloon();
      const updatedProgress = await RoundProgress.findOneAndUpdate(
        {
          _id: progress._id,
          team: teamId,
          status: "in_progress",
          "gameState.turn": turn,
        },
        {
          $inc: { pointsEarned: pointsBanked },
          $set: { gameState: { turn: turn + 1, ...next } },
        },
        { new: true, session, runValidators: true },
      );
      if (!updatedProgress) {
        throw new ApiError(409, "This balloon was already collected");
      }

      const updatedTeam = await Team.findByIdAndUpdate(
        teamId,
        { $inc: { points: pointsBanked } },
        { new: true, session },
      );
      if (!updatedTeam) {
        throw new ApiError(404, "Team not found");
      }

      result = {
        burst,
        pointsBanked,
        teamPoints: updatedTeam.points,
        roundPointsEarned: updatedProgress.pointsEarned,
        balloon: { turn: turn + 1, color: next.color },
        switchAvailableAt: getBalloonSwitchAvailableAt(next.spawnedAt),
      };
    });
  } finally {
    await session.endSession();
  }

  return res
    .status(200)
    .json(new ApiResponse(200, result, "Balloon updated successfully"));
});

// Begins play, after the intro and demo. The round timer starts here, the
// first time it is called, and the team gets its first question (or card
// turn, or balloon). Calling it again just returns the current state.
const playRound = asyncHandler(async (req, res) => {
  const { roundId } = req.params;
  const teamId = req.team?._id;

  if (!mongoose.Types.ObjectId.isValid(roundId)) {
    throw new ApiError(400, "A valid round ID is required");
  }
  if (!teamId) {
    throw new ApiError(401, "Team authentication is required");
  }

  const round = await GameRound.findById(roundId);
  if (!round) {
    throw new ApiError(404, "Round not found");
  }
  if (round.status !== "active") {
    throw new ApiError(409, "Round is not active");
  }

  let progress = await RoundProgress.findOne({
    team: teamId,
    round: round._id,
  });
  if (!progress || progress.status !== "in_progress") {
    throw new ApiError(409, "Start the round before playing");
  }

  // Only sets the start time once, so a repeated call cannot restart the timer.
  if (!progress.startedAt) {
    progress =
      (await RoundProgress.findOneAndUpdate(
        { _id: progress._id, startedAt: null },
        { $set: { startedAt: new Date() } },
        { new: true },
      )) ?? (await RoundProgress.findById(progress._id));
  }

  let content;
  if (round.roundType === "credit_earning") {
    const cardRisk = getCardRisk(progress.gameState?.turn ?? 0);
    content = {
      cardTurn: progress.gameState?.turn,
      cardPickAvailableAt:
        progress.gameState?.nextPickAvailableAt ?? null,
      cardRiskLevel: cardRisk.label,
      cardRiskMultiplier: cardRisk.multiplier,
    };
  } else if (round.gameConfig?.gameType === "balloon_burst") {
    // The current balloon, so a refreshed page can carry on.
    content = {
      balloon: progress.gameState?.color
        ? {
            turn: progress.gameState.turn,
            color: progress.gameState.color,
            switchAvailableAt: getBalloonSwitchAvailableAt(
              progress.gameState.spawnedAt,
            ),
          }
        : null,
    };
  } else {
    const questionId = progress.questionOrder[progress.currentQuestionIndex];
    const question = questionId
      ? await Question.findById(questionId).select(
          "questionCode questionType questionData points",
        )
      : null;
    if (!question) {
      throw new ApiError(409, "Current question is unavailable");
    }
    const attack =
      round.attackEnabled && round.attack
        ? await Attack.findById(round.attack)
        : null;
    content = {
      currentQuestion: {
        ...question.toObject(),
        isPenaltyQuestion: isPenaltyQuestionAt(
          attack,
          progress.currentQuestionIndex,
        ),
      },
    };
  }

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        startedAt: progress.startedAt,
        duration: round.duration,
        progress: toClientProgress(progress),
        ...content,
      },
      "Play started successfully",
    ),
  );
});

export {
  playRound,
  nextBalloon,
  pickCard,
  startRound,
  submitAnswer,
  skipQuestion,
  completeRound,
  getDefenceOptions,
  purchaseDefence,
};
