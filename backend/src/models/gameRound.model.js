import mongoose from "mongoose";

const gameRoundSchema = new mongoose.Schema(
  {
    roundNumber: {
      type: Number,
      required: true,
      unique: true,
    },
    roundName: {
      type: String,
      required: true,
      trim: true,
    },
    roundType: {
      type: String,
      enum: ["assessment", "credit_earning"],
      default: "assessment",
      required: true,
    },
    roundDescription: {
      type: String,
      required: true,
    },
    duration: {
      type: Number,
      required: true,
    },
    status: {
      type: String,
      enum: ["upcoming", "active", "completed"],
      default: "upcoming",
    },
    questions: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Question",
      },
    ],
    gameConfig: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    attackEnabled: {
      type: Boolean,
      default: false,
    },
    attack: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Attack",
    },
    attackFrequencyRolls: {
      type: mongoose.Schema.Types.Mixed,
      default: () => ({}),
    },
    // defenceEnabled: {
    //   type: Boolean,
    //   default: false,
    // },

    // defence: {
    //   type: mongoose.Schema.Types.ObjectId,
    //   ref: "Defence",
    // },
  },
  {
    timestamps: true,
  },
);

const GameRound = mongoose.model("GameRound", gameRoundSchema);
export default GameRound;
