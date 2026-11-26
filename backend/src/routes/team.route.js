import { Router } from "express";

import {
  getCurrentTeam,
  loginTeam,
  logoutTeam,
} from "../controllers/team.controller.js";
import {
  teamLoginLimiter,
  verifyJWT,
} from "../middleware/auth.middleware.js";

const router = Router();

router.route("/login").post(teamLoginLimiter, loginTeam);
router.route("/logout").post(verifyJWT, logoutTeam);
router.route("/me").get(verifyJWT, getCurrentTeam);

export default router;
