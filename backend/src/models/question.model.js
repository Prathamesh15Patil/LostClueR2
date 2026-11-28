import mongoose from "mongoose";

const questionSchema = new mongoose.Schema(
  {
    questionCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },

    questionType: {
      type: String,
      enum: [
        "bodmas",
        "missing_letters",
        "turtle_family",
        "sudoku",
        // "missing_number",
        "balloon_burst",
      ],
      required: true,
    },

    // Optional. Easy questions are served first in each team's question order.
    difficulty: {
      type: String,
      enum: ["easy", "mid"],
    },

    // Actual question/game configuration
    questionData: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
    },

    // Used by the backend to validate submissions.
    // Excluded from query results by default.
    answerKey: {
      type: mongoose.Schema.Types.Mixed,
      required: true,
      select: false,
    },

    points: {
      type: Number,
      required: true,
      min: 0,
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

const Question = mongoose.model("Question", questionSchema);

export default Question;
