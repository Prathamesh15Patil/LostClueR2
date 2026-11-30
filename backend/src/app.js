import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import mongoose from "mongoose";

const app = express();
app.set("trust proxy", 1);

const allowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  ...(process.env.FRONTEND_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim().replace(/\/+$/, ""))
    .filter(Boolean),
];

app.use(cors({ origin: allowedOrigins, credentials: true }));
app.use(express.json());
app.use(cookieParser());

// Health check for Render and uptime monitors. No auth, reads state only.
app.get("/health", (_req, res) => {
  const dbConnected = mongoose.connection.readyState === 1;
  res.status(dbConnected ? 200 : 503).json({
    status: dbConnected ? "ok" : "unavailable",
    dbConnected,
    uptime: process.uptime(),
    timestamp: Date.now(),
  });
});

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

// Sends every error as JSON instead of an HTML page.
app.use((error, _req, res, next) => {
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

export default app;
