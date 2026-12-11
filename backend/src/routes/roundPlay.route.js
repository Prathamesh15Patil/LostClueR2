import { Router } from "express";
import {
  completeRound,
  getDefenceOptions,
  nextBalloon,
  pickCard,
  playRound,
  purchaseDefence,
  skipQuestion,
  startRound,
  submitAnswer,
} from "../controllers/roundplay.controller.js";
import { verifyJWT } from "../middleware/auth.middleware.js";

const router = Router();

// /api/rounds/:roundId/(start , play , answer , complete , defences , defence , card , balloon)
router.route("/:roundId/start").post(verifyJWT, startRound);
router.route("/:roundId/play").post(verifyJWT, playRound);
router.route("/:roundId/answer").post(verifyJWT, submitAnswer);
router.route("/:roundId/skip").post(verifyJWT, skipQuestion);
router.route("/:roundId/complete").post(verifyJWT, completeRound);
router.route("/:roundId/card").post(verifyJWT, pickCard);
router.route("/:roundId/balloon").post(verifyJWT, nextBalloon);
router.route("/:roundId/defences").get(verifyJWT, getDefenceOptions);
router.route("/:roundId/defence").post(verifyJWT, purchaseDefence);

export default router;
