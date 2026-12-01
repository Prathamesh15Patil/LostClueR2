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

    teamName: {
      type: String,
      trim: true,
    },

    roundName: {
      type: String,
      trim: true,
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

    // This team's own question sequence, set once when the round starts.
    questionOrder: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Question",
      },
    ],

    // Per-game working state kept on the server, never sent to the client.
    // Card game: { turn, cards } with the hidden faces of the current turn.
    gameState: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },

    // Start offsets (seconds from round start) of the timed attack, set once.
    attackSchedule: [Number],

    // Total seconds deducted by the time-penalty attack. Counted as extra
    // elapsed time in every timer check.
    penaltySeconds: {
      type: Number,
      default: 0,
      min: 0,
    },

    // Penalty questions already penalized, so each costs time at most once.
    penalizedQuestions: [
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

    turtleAnswerCooldownUntil: {
      type: Date,
      default: null,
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
