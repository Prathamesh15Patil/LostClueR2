import mongoose from "mongoose";

const defenceSchema = new mongoose.Schema(
  {
    defenceName: {
      type: String,
      required: true,
      trim: true,
    },

    attack: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Attack",
      required: true,
    },

    level: {
      type: String,
      enum: ["basic", "advanced", "premium"],
      required: true,
    },

    cost: {
      type: Number,
      required: true,
      min: 0,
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

// Only one defence per attack at each level
defenceSchema.index({ attack: 1, level: 1 }, { unique: true });

const Defence = mongoose.model("Defence", defenceSchema);

export default Defence;
