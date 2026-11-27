import mongoose from "mongoose";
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

  let currentQuestion;
  if (round.roundType === "assessment") {
    if (!round.questions?.length) {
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
      const { attackName, attackType, description, configuration } =
        round.attack;
      const safeConfiguration = {};

      if (
        attackType === "multiple_submit" &&
        typeof configuration?.buttonCount === "number"
      ) {
        safeConfiguration.buttonCount = configuration.buttonCount;
      } else if (attackType === "blackout" || attackType === "blur") {
        if (typeof configuration?.delay === "number") {
          safeConfiguration.delay = configuration.delay;
        }
        if (typeof configuration?.duration === "number") {
          safeConfiguration.duration = configuration.duration;
        }
      }

      attack = {
        _id: round.attack._id,
        attackName,
        attackType,
        description,
        configuration: safeConfiguration,
      };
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

  if (!progress) {
    progress = await RoundProgress.create({
      team: teamId,
      round: round._id,
      status: "in_progress",
      startedAt: new Date(),
    });
  } else if (progress.status === "not_started") {
    progress.status = "in_progress";
    progress.startedAt = new Date();
    await progress.save();
  } else if (progress.status !== "in_progress") {
    throw new ApiError(409, "Round progress has an invalid status");
  }

  if (round.roundType === "assessment") {
    const currentQuestionId = round.questions[progress.currentQuestionIndex];
    currentQuestion = currentQuestionId
      ? await Question.findById(currentQuestionId).select(
          "questionCode questionType questionData points",
        )
      : null;
    if (!currentQuestion) {
      throw new ApiError(409, "Current question is unavailable");
    }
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
        progress,
        ...(currentQuestion && { currentQuestion }),
        ...(attack && { attack, defenceOptions }),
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

      const progress = await RoundProgress.findOne({
        team: teamId,
        round: round._id,
      }).session(session);

      if (!progress || progress.status !== "in_progress") {
        throw new ApiError(409, "Round is not in progress for this team");
      }
      if (
        !progress.startedAt ||
        !Number.isFinite(progress.startedAt.getTime()) ||
        !Number.isFinite(round.duration)
      ) {
        throw new ApiError(500, "Round timer is not configured correctly");
      }
      const elapsedSeconds = (Date.now() - progress.startedAt.getTime()) / 1000;
      if (elapsedSeconds >= round.duration) {
        throw new ApiError(409, "Round time has expired");
      }

      const questionIndex = progress.currentQuestionIndex;
      const expectedQuestionId = round.questions[questionIndex];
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
        return;
      }

      const nextQuestionIndex = questionIndex + 1;
      const roundCompleted = nextQuestionIndex >= round.questions.length;
      const progressUpdate = {
        $inc: {
          currentQuestionIndex: 1,
          pointsEarned: question.points,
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
        { $inc: { points: question.points } },
        { new: true, session },
      );
      if (!updatedTeam) {
        throw new ApiError(404, "Team not found");
      }

      let nextQuestion;
      if (!roundCompleted) {
        nextQuestion = await Question.findById(
          round.questions[nextQuestionIndex],
        )
          .select("questionCode questionType questionData points")
          .session(session);
        if (!nextQuestion) {
          throw new ApiError(404, "Next question not found");
        }
      }

      result = {
        correct: true,
        pointsAwarded: question.points,
        teamPoints: updatedTeam.points,
        progress: updatedProgress,
        roundCompleted,
        ...(nextQuestion && { nextQuestion }),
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
      .json(new ApiResponse(200, { progress }, "Round is already completed"));
  }
  if (progress.status !== "in_progress") {
    throw new ApiError(409, "Round is not in progress for this team");
  }
  if (round.roundType === "assessment") {
    if (
      !progress.startedAt ||
      !Number.isFinite(progress.startedAt.getTime()) ||
      !Number.isFinite(round.duration) ||
      round.duration < 0
    ) {
      throw new ApiError(500, "Round timer is not configured correctly");
    }

    const elapsedSeconds = (Date.now() - progress.startedAt.getTime()) / 1000;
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
            { progress: latestProgress },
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
        { progress: completedProgress },
        "Round completed successfully",
      ),
    );
});

export { startRound, submitAnswer, completeRound };
