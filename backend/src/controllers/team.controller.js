import jwt from "jsonwebtoken";
import mongoose from "mongoose";

import GameRound from "../models/gameRound.model.js";
import Team from "../models/team.model.js";
import RoundProgress from "../models/roundProgress.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const isProduction = process.env.NODE_ENV === "production";
const MAX_FULLSCREEN_EXITS = 5;

const tokenOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? "none" : "lax",
  maxAge: 1 * 24 * 60 * 60 * 1000,
};

const getJwtSecret = () => {
  if (!process.env.JWT_SECRET) {
    throw new ApiError(500, "JWT secret is not configured");
  }

  return process.env.JWT_SECRET;
};

const createTeamToken = (team) =>
  jwt.sign(
    {
      teamId: team._id.toString(),
    },
    getJwtSecret(),
    {
      expiresIn: "1d",
    },
  );

const toSafeTeam = (team) => {
  const safeTeam = team.toObject();
  delete safeTeam.accessCode;
  return safeTeam;
};

const loginTeam = asyncHandler(async (req, res) => {
  const { teamName, accessCode } = req.body;

  if (
    typeof teamName !== "string" ||
    typeof accessCode !== "string" ||
    !teamName.trim() ||
    !accessCode.trim()
  ) {
    throw new ApiError(400, "Team name and access code are required");
  }

  const team = await Team.findOne({
    teamName: teamName.trim(),
  }).select("+accessCode");

  if (!team) {
    throw new ApiError(401, "Invalid team credentials");
  }

  if (team.isDisqualified) {
    throw new ApiError(401, "Invalid team credentials");
  }

  if (team.accessCode !== accessCode.trim()) {
    throw new ApiError(401, "Invalid team credentials");
  }

  const token = createTeamToken(team);

  res.cookie("token", token, tokenOptions);

  return res
    .status(200)
    .json(
      new ApiResponse(
        200,
        { team: toSafeTeam(team) },
        "Team logged in successfully",
      ),
    );
});

const logoutTeam = asyncHandler(async (_req, res) => {
  res.clearCookie("token", tokenOptions);

  return res
    .status(200)
    .json(new ApiResponse(200, null, "Team logged out successfully"));
});

const getCurrentTeam = asyncHandler(async (req, res) => {
  const team = await Team.findById(req.team._id).select("-accessCode");

  if (!team) {
    throw new ApiError(404, "Team not found");
  }

  return res
    .status(200)
    .json(new ApiResponse(200, { team }, "Team fetched successfully"));
});

const recordFullscreenExit = asyncHandler(async (req, res) => {
  const { eventId } = req.body ?? {};
  if (typeof eventId !== "string" || !eventId.trim() || eventId.length > 128) {
    throw new ApiError(400, "A valid fullscreen exit event ID is required");
  }

  const session = await mongoose.startSession();
  let result;
  try {
    await session.withTransaction(async () => {
      const team = await Team.findById(req.team._id)
        .select("+fullscreenExitEventIds")
        .session(session);
      if (!team) {
        throw new ApiError(404, "Team not found");
      }

      const recordedEventIds = team.fullscreenExitEventIds ?? [];
      if (recordedEventIds.includes(eventId)) {
        result = {
          exitCount: team.fullscreenExitCount,
          maxExitWarnings: MAX_FULLSCREEN_EXITS,
          disqualified: team.isDisqualified,
        };
        return;
      }

      if (team.isDisqualified) {
        result = {
          exitCount: team.fullscreenExitCount,
          maxExitWarnings: MAX_FULLSCREEN_EXITS,
          disqualified: true,
        };
        return;
      }

      const exitCount = (team.fullscreenExitCount ?? 0) + 1;
      const disqualified = exitCount > MAX_FULLSCREEN_EXITS;
      const now = new Date();
      team.fullscreenExitCount = exitCount;
      team.fullscreenExitEventIds.push(eventId);

      if (disqualified) {
        team.isDisqualified = true;
        team.disqualifiedAt = now;
        team.points = 0;
        team.status = "completed";

        const rounds = await GameRound.find()
          .select("_id roundName")
          .session(session)
          .lean();
        const existingProgress = await RoundProgress.find({
          team: team._id,
        })
          .select("round completedAt")
          .session(session)
          .lean();
        const completedAtByRound = new Map(
          existingProgress.map((progress) => [
            String(progress.round),
            progress.completedAt,
          ]),
        );

        if (rounds.length) {
          await RoundProgress.bulkWrite(
            rounds.map((round) => ({
              updateOne: {
                filter: { team: team._id, round: round._id },
                update: {
                  $set: {
                    teamName: team.teamName,
                    roundName: round.roundName,
                    pointsEarned: 0,
                    status: "completed",
                    completedAt:
                      completedAtByRound.get(String(round._id)) ?? now,
                    gameState: null,
                  },
                },
                upsert: true,
              },
            })),
            { session },
          );
        }
      }

      await team.save({ session });
      result = {
        exitCount,
        maxExitWarnings: MAX_FULLSCREEN_EXITS,
        disqualified,
      };
    });
  } finally {
    await session.endSession();
  }

  return res.status(200).json(
    new ApiResponse(
      200,
      result,
      result.disqualified
        ? "Team disqualified; all rounds were completed with zero points"
        : "Fullscreen exit warning recorded",
    ),
  );
});

export { getCurrentTeam, loginTeam, logoutTeam, recordFullscreenExit };
