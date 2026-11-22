import mongoose from "mongoose";

const roundProgressSchema = new mongoose.Schema(
  {
    team: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Team",
      required: true,
    },

    round: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "GameRound",
      required: true,
    },

    currentQuestionIndex: {
      type: Number,
      default: 0,
      min: 0,
    },

    completedQuestions: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Question",
      },
    ],

    pointsEarned: {
      type: Number,
      default: 0,
      min: 0,
    },

    selectedDefence: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Defence",
      default: null,
    },

    status: {
      type: String,
      enum: ["not_started", "in_progress", "completed"],
      default: "not_started",
    },

    startedAt: {
      type: Date,
      default: null,
    },

    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

// A team can have only one progress record per round
roundProgressSchema.index({ team: 1, round: 1 }, { unique: true });

const RoundProgress = mongoose.model("RoundProgress", roundProgressSchema);

export default RoundProgress;
