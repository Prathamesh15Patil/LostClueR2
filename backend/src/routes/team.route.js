import { Router } from "express";

import {
  getCurrentTeam,
  loginTeam,
  logoutTeam,
  recordFullscreenExit,
} from "../controllers/team.controller.js";
import {
  teamLoginLimiter,
  verifyJWT,
} from "../middleware/auth.middleware.js";

const router = Router();

router.route("/login").post(teamLoginLimiter, loginTeam);
router.route("/logout").post(verifyJWT, logoutTeam);
router.route("/me").get(verifyJWT, getCurrentTeam);
router.route("/fullscreen-exit").post(verifyJWT, recordFullscreenExit);

export default router;
