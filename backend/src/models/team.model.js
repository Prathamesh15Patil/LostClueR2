import mongoose from "mongoose";

const teamSchema = new mongoose.Schema(
  {
    teamName: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    leaderName: {
      type: String,
      required: true,
      trim: true,
    },
    leaderEmail: {
      type: String,
      required: true,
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
    fullscreenExitCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    fullscreenExitEventIds: {
      type: [String],
      default: [],
      select: false,
    },
    isDisqualified: {
      type: Boolean,
      default: false,
    },
    disqualifiedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

const Team = mongoose.model("Team", teamSchema);

export default Team;
