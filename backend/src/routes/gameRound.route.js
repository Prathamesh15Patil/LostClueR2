import { Router } from "express";
import { getRoundById } from "../controllers/gameRound.controller.js";
import { verifyJWT } from "../middleware/auth.middleware.js";

const router = Router();

router.get("/:roundId", verifyJWT, getRoundById);

export default router;
