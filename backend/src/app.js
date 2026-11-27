import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";

const app = express();
const allowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  ...(process.env.FRONTEND_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
];

app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json());
app.use(cookieParser());

import teamRoutes from "./routes/team.route.js";
app.use("/api/teams", teamRoutes);

import gameRoundRoutes from "./routes/gameRound.route.js";
app.use("/api/rounds", gameRoundRoutes);

import roundPlayRoutes from "./routes/roundPlay.route.js";
app.use("/api/rounds", roundPlayRoutes);

import leaderboardRouter from "./routes/leaderboard.route.js";
app.use("/api/leaderboard", leaderboardRouter);

import adminRouter from "./routes/admin.route.js";
app.use("/api/admin", adminRouter);

export default app;
