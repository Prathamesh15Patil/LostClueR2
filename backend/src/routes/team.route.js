import { Router } from "express";

import {
  getCurrentTeam,
  loginTeam,
  logoutTeam,
} from "../controllers/team.controller.js";
import { verifyJWT } from "../middleware/auth.middleware.js";

const router = Router();

router.route("/login").post(loginTeam);
router.route("/logout").post(verifyJWT, logoutTeam);
router.route("/me").get(verifyJWT, getCurrentTeam);

export default router;
