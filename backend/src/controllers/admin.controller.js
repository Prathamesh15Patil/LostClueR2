import jwt from "jsonwebtoken";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { asyncHandler } from "../utils/asyncHandler.js";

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
    process.env.ADMIN_JWT_SECRET,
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

export { adminLogin, adminLogout };