import mongoose from "mongoose";

const teamSchema = new mongoose.Schema(
  {
    teamName: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    accessCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      select: false,
    },
    points: {
      type: Number,
      default: 0,
    },
    roundsPlayed: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "GameRound",
      },
    ],
    status: {
      type: String,
      enum: ["not_started", "in_progress", "completed"],
      default: "not_started",
    },
  },
  {
    timestamps: true,
  },
);

const Team = mongoose.model("Team", teamSchema);

export default Team;
