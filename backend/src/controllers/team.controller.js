import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";

import Team from "../models/team.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const tokenOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax",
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

  const isAccessCodeValid = await bcrypt.compare(
    accessCode.trim(),
    team.accessCode,
  );

  if (!isAccessCodeValid) {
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

export { loginTeam, logoutTeam, getCurrentTeam };
