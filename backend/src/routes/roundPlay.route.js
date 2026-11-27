import { Router } from "express";
import {
  completeRound,
  startRound,
  submitAnswer,
} from "../controllers/roundplay.controller.js";
import { verifyJWT } from "../middleware/auth.middleware.js";

const router = Router();

// /api/rounds/:roundId/(start , answer , complete)
router.route("/:roundId/start").post(verifyJWT, startRound);
router.route("/:roundId/answer").post(verifyJWT, submitAnswer);
router.route("/:roundId/complete").post(verifyJWT, completeRound);

export default router;
