import mongoose from "mongoose";

const attackSchema = new mongoose.Schema(
  {
    attackName: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    attackType: {
      type: String,
      enum: ["multiple_submit", "blackout", "blur", "time_penalty", "screen_shake"],
      required: true,
    },

    description: {
      type: String,
      required: true,
    },

    configuration: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },

    isActive: {
      type: Boolean,
      default: true,
    },
  },
  {
    timestamps: true,
  },
);

const Attack = mongoose.model("Attack", attackSchema);

export default Attack;
