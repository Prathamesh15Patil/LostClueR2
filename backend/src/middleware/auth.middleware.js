import jwt from "jsonwebtoken";
import { rateLimit } from "express-rate-limit";
import Team from "../models/team.model.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";

const teamLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  handler: (_req, res) =>
    res
      .status(429)
      .json(
        new ApiResponse(429, null, "Too many login attempts. Try again later."),
      ),
});

export const verifyJWT = async (req, res, next) => {
  let decoded;
  try {
    const token = req.cookies?.token;

    if (!token) {
      throw new ApiError(401, "Unauthorized");
    }

    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return next(
      error instanceof ApiError
        ? error
        : new ApiError(401, "Invalid or expired token"),
    );
  }

  try {
    const team = await Team.findById(decoded.teamId).select("isDisqualified");
    if (!team) {
      throw new ApiError(401, "Team session is no longer valid");
    }

    const requestPath = req.originalUrl.split("?")[0];
    const allowedForDisqualifiedTeam =
      (req.method === "GET" && requestPath.endsWith("/teams/me")) ||
      (req.method === "POST" &&
        (requestPath.endsWith("/teams/logout") ||
          requestPath.endsWith("/teams/fullscreen-exit")));
    if (team.isDisqualified && !allowedForDisqualifiedTeam) {
      throw new ApiError(403, "This team has been disqualified");
    }

    req.team = { _id: team._id };
    return next();
  } catch (error) {
    return next(error);
  }
};

export { teamLoginLimiter };
