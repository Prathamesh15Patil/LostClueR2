import GameRound from "../models/gameRound.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import Attack from "../models/attack.model.js";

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
        buttonCount: config.buttonCount,
      };
    } else if (
      round.attack.attackType === "blackout" ||
      round.attack.attackType === "blur"
    ) {
      round.attack.configuration = {
        delay: config.delay,
        duration: config.duration,
      };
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

export { getRoundById };
