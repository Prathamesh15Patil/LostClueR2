import { Router } from "express";
import {
  getAllRounds,
  getRoundById,
} from "../controllers/gameRound.controller.js";
import { verifyJWT } from "../middleware/auth.middleware.js";

const router = Router();

router.get("/", verifyJWT, getAllRounds);
router.get("/:roundId", verifyJWT, getRoundById);

export default router;
