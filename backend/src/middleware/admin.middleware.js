import jwt from "jsonwebtoken";
import { rateLimit } from "express-rate-limit";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

const adminLoginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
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

const verifyAdmin = asyncHandler(async (req, res, next) => {
  const token = req.cookies?.adminToken;

  if (!token) {
    throw new ApiError(401, "Unauthorized admin access");
  }

  let decodedToken;
  try {
    decodedToken = jwt.verify(token, process.env.ADMIN_JWT_SECRET);
  } catch (error) {
    if (error instanceof jwt.JsonWebTokenError) {
      throw new ApiError(401, "Unauthorized admin access");
    }

    throw error;
  }

  if (decodedToken.role !== "admin") {
    throw new ApiError(403, "Forbidden: Admin access required");
  }

  req.admin = decodedToken;

  next();
});

export { adminLoginLimiter, verifyAdmin };