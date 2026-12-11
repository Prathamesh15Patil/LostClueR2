import { randomInt } from "node:crypto";
import jwt from "jsonwebtoken";
import Team from "../models/team.model.js";
import RoundProgress from "../models/roundProgress.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { sendAccessCodeEmail } from "../utils/mailer.js";

const getAdminJwtSecret = () => {
  if (!process.env.ADMIN_JWT_SECRET) {
    throw new ApiError(500, "Admin JWT secret is not configured.");
  }

  return process.env.ADMIN_JWT_SECRET;
};

const getAdminCookieOptions = () => ({
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: process.env.ADMIN_COOKIE_SAME_SITE || "lax",
  path: "/",
  maxAge: 24 * 60 * 60 * 1000,
});

const adminLogin = asyncHandler(async (req, res) => {
  const { username, password } = req.body ?? {};

  if (
    typeof username !== "string" ||
    !username ||
    typeof password !== "string" ||
    !password
  ) {
    throw new ApiError(400, "Username and password are required");
  }

  if (
    username !== process.env.ADMIN_USERNAME ||
    password !== process.env.ADMIN_PASSWORD
  ) {
    throw new ApiError(401, "Invalid admin credentials");
  }

  const adminToken = jwt.sign(
    { role: "admin" },
    getAdminJwtSecret(),
    { expiresIn: "1d" },
  );

  return res
    .status(200)
    .cookie("adminToken", adminToken, getAdminCookieOptions())
    .json(
      new ApiResponse(200, { username }, "Admin login successful"),
    );
});

const adminLogout = asyncHandler(async (_req, res) => {
  const cookieOptions = getAdminCookieOptions();
  delete cookieOptions.maxAge;

  return res
    .clearCookie("adminToken", cookieOptions)
    .status(200)
    .json(new ApiResponse(200, null, "Admin logged out successfully"));
});

const getRoundProgress = asyncHandler(async (_req, res) => {
  const records = await RoundProgress.find()
    .sort({ updatedAt: -1 })
    .populate({ path: "team", select: "teamName" })
    .populate({ path: "round", select: "roundName roundNumber" })
    .lean();

  const updates = [];
  const progress = records.map((record, index) => {
    const teamName = record.team?.teamName || record.teamName || "Unknown team";
    const roundName = record.round?.roundName || record.roundName || "Unknown round";
    const snapshot = {};

    if (record.team?.teamName && record.teamName !== record.team.teamName) {
      snapshot.teamName = record.team.teamName;
    }
    if (record.round?.roundName && record.roundName !== record.round.roundName) {
      snapshot.roundName = record.round.roundName;
    }
    if (Object.keys(snapshot).length) {
      updates.push({
        updateOne: {
          filter: { _id: record._id },
          update: { $set: snapshot },
        },
      });
    }

    return {
      key: `${teamName}-${roundName}-${record.startedAt?.toISOString?.() ?? index}`,
      teamName,
      roundName,
      roundNumber: record.round?.roundNumber ?? null,
      status: record.status,
      pointsEarned: record.pointsEarned,
      startedAt: record.startedAt,
      completedAt: record.completedAt,
      updatedAt: record.updatedAt,
    };
  });

  if (updates.length) {
    await RoundProgress.bulkWrite(updates, { timestamps: false });
  }

  return res.status(200).json(
    new ApiResponse(
      200,
      { progress },
      "Round progress fetched successfully",
    ),
  );
});

const allocateTeamName = async (teamLabel) => {
  const teams = await Team.find({ teamName: /_LOST\d+$/ })
    .select("teamName")
    .lean();
  const highestSuffix = teams.reduce((highest, team) => {
    const match = team.teamName.match(/_LOST(\d+)$/);
    return match ? Math.max(highest, Number(match[1])) : highest;
  }, 0);

  return `${teamLabel}_LOST${String(highestSuffix + 1).padStart(2, "0")}`;
};

const generateUniqueAccessCode = async () => {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const accessCode = String(randomInt(100000, 1000000));
    if (!(await Team.exists({ accessCode }))) {
      return accessCode;
    }
  }

  throw new ApiError(503, "Unable to generate a unique access code.");
};

const generateAccessCode = asyncHandler(async (req, res) => {
  const { teamName, leaderName, leaderEmail } = req.body ?? {};

  if (
    typeof teamName !== "string" ||
    !/^[a-zA-Z0-9]{1,40}$/.test(teamName.trim())
  ) {
    throw new ApiError(
      400,
      "Team name must contain 1 to 40 letters or numbers.",
    );
  }
  if (typeof leaderName !== "string" || !leaderName.trim()) {
    throw new ApiError(400, "Leader name is required.");
  }
  if (
    typeof leaderEmail !== "string" ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(leaderEmail.trim())
  ) {
    throw new ApiError(400, "A valid leader email is required.");
  }

  const generatedTeamName = await allocateTeamName(teamName.trim());
  const accessCode = await generateUniqueAccessCode();
  const previewToken = jwt.sign(
    {
      purpose: "team-registration-preview",
      teamName: generatedTeamName,
      leaderName: leaderName.trim(),
      leaderEmail: leaderEmail.trim(),
      accessCode,
    },
    getAdminJwtSecret(),
    {
      audience: "team-registration-preview",
      expiresIn: "15m",
    },
  );

  return res.status(200).json(
    new ApiResponse(
      200,
      {
        teamId: generatedTeamName,
        teamName: generatedTeamName,
        leaderName: leaderName.trim(),
        leaderEmail: leaderEmail.trim(),
        accessCode,
        previewToken,
        expiresInSeconds: 900,
      },
      "Team access code generated.",
    ),
  );
});

const registerTeam = asyncHandler(async (req, res) => {
  const { previewToken } = req.body ?? {};
  if (typeof previewToken !== "string" || !previewToken) {
    throw new ApiError(400, "A valid preview token is required.");
  }

  let preview;
  try {
    preview = jwt.verify(previewToken, getAdminJwtSecret(), {
      audience: "team-registration-preview",
    });
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      throw new ApiError(400, "Preview token is invalid or expired.");
    }
    throw error;
  }

  if (
    typeof preview !== "object" ||
    preview.purpose !== "team-registration-preview" ||
    typeof preview.teamName !== "string" ||
    typeof preview.leaderName !== "string" ||
    typeof preview.leaderEmail !== "string" ||
    typeof preview.accessCode !== "string" ||
    !/^\d{6}$/.test(preview.accessCode)
  ) {
    throw new ApiError(400, "Preview token is invalid or expired.");
  }

  let team;
  try {
    team = await Team.create({
      teamName: preview.teamName,
      leaderName: preview.leaderName,
      leaderEmail: preview.leaderEmail,
      accessCode: preview.accessCode,
    });
  } catch (error) {
    if (error.code === 11000) {
      throw new ApiError(
        409,
        "This preview has already been registered. Generate a new preview.",
      );
    }
    throw error;
  }

  return res.status(201).json(
    new ApiResponse(
      201,
      {
        team: {
          teamId: team.teamName,
          teamName: team.teamName,
        },
      },
      "Team registered successfully.",
    ),
  );
});

// Emails a registered team's name and access code to its leader.
const emailTeamCredentials = asyncHandler(async (req, res) => {
  const { teamName } = req.body ?? {};
  if (typeof teamName !== "string" || !teamName.trim()) {
    throw new ApiError(400, "A team name is required.");
  }

  const team = await Team.findOne({ teamName: teamName.trim() }).select(
    "+accessCode",
  );
  if (!team) {
    throw new ApiError(404, "Team not found.");
  }

  if (!team.accessCode) {
    throw new ApiError(500, "This team has no access code on record.");
  }

  await sendAccessCodeEmail({
    to: team.leaderEmail,
    leaderName: team.leaderName,
    teamName: team.teamName,
    accessCode: team.accessCode,
  });

  return res
    .status(200)
    .json(new ApiResponse(200, { sentTo: team.leaderEmail }, "Email sent."));
});

export {
  emailTeamCredentials,
  adminLogin,
  adminLogout,
  generateAccessCode,
  getRoundProgress,
  registerTeam,
};