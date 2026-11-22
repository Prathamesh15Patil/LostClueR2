import express from "express";
import cookieParser from "cookie-parser";

const app = express();

app.use(express.json());
app.use(cookieParser());

import teamRoutes from "./routes/team.routes.js";
app.use("/api/teams", teamRoutes);

import gameRoundRoutes from "./routes/gameRound.route.js";
app.use("/api/rounds", gameRoundRoutes);

export default app;
