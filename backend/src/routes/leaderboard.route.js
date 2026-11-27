import { Router } from "express";
import { getLeaderboard, getMyRank } from "../controllers/leaderboard.controller.js";
import { verifyJWT } from "../middleware/auth.middleware.js";

const router = Router();

router.get("/", getLeaderboard);
router.get("/me", verifyJWT, getMyRank);

export default router;