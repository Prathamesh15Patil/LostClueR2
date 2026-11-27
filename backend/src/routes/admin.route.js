import { Router } from "express";
import { getLeaderboard } from "../controllers/leaderboard.controller.js";
import {
  adminLogin,
  adminLogout,
  generateAccessCode,
  registerTeam,
} from "../controllers/admin.controller.js";
import {
  adminLoginLimiter,
  verifyAdmin,
} from "../middleware/admin.middleware.js";

const router = Router();

router.post("/login", adminLoginLimiter, adminLogin);
router.post("/logout", adminLogout);
router.post("/generateAccessCode", verifyAdmin, generateAccessCode);
router.post("/register", verifyAdmin, registerTeam);
router.get("/", verifyAdmin, getLeaderboard);

router.use((error, _req, res, next) => {
  if (res.headersSent) {
    return next(error);
  }

  const statusCode =
    Number.isInteger(error.statusCode) &&
    error.statusCode >= 400 &&
    error.statusCode <= 599
      ? error.statusCode
      : 500;

  if (statusCode >= 500) {
    console.error(error);
  }

  return res.status(statusCode).json({
    success: false,
    message:
      statusCode >= 500 && process.env.NODE_ENV === "production"
        ? "Internal server error"
        : error.message,
  });
});

export default router;