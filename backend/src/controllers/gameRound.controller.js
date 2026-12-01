import GameRound from "../models/gameRound.model.js";
import RoundProgress from "../models/roundProgress.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import Attack from "../models/attack.model.js";

// All rounds in play order, with this team's progress status for each.
const getAllRounds = asyncHandler(async (req, res) => {
  const [rounds, progresses] = await Promise.all([
    GameRound.find()
      .sort({ roundNumber: 1 })
      .select(
        "roundNumber roundName roundType roundDescription duration status attackEnabled gameConfig.gameType gameConfig.title",
      )
      .lean(),
    RoundProgress.find({ team: req.team._id })
      .select("round status pointsEarned")
      .lean(),
  ]);

  const progressByRound = new Map(
    progresses.map((progress) => [String(progress.round), progress]),
  );

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        rounds: rounds.map((round) => {
          const progress = progressByRound.get(String(round._id));
          return {
            ...round,
            progressStatus: progress?.status ?? "not_started",
            pointsEarned: progress?.pointsEarned ?? 0,
          };
        }),
      },
      "Rounds fetched successfully",
    ),
  );
});

const getRoundById = asyncHandler(async (req, res) => {
  const { roundId } = req.params;

  if (!roundId) {
    throw new ApiError(400, "Round ID is required");
  }

  const round = await GameRound.findById(roundId).populate({
    path: "attack",
    select: "attackName attackType description configuration",
  });

  if (!round) {
    throw new ApiError(404, "Round not found");
  }

  // Remove secret attack configuration before sending to frontend
  if (round.attack) {
    const config = round.attack.configuration;

    if (round.attack.attackType === "multiple_submit") {
      round.attack.configuration = {
        buttonCount: 10,
      };
    } else if (
      round.attack.attackType === "blackout" ||
      round.attack.attackType === "blur"
    ) {
      round.attack.configuration = {
        delay: config.delay,
        duration: config.duration,
      };
    } else {
      // Other attack types (e.g. time_penalty) keep their configuration private.
      round.attack.configuration = {};
    }
  }

  const roundData = round.toObject();
  if (round.roundType === "assessment") {
    delete roundData.questions;
  }

  return res
    .status(200)
    .json(
      new ApiResponse(200, { round: roundData }, "Round fetched successfully"),
    );
});

export { getAllRounds, getRoundById };
