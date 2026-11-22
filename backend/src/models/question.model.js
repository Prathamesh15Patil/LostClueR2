import mongoose from "mongoose";

const questionSchema = new mongoose.Schema(
  {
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

    title: {
      type: String,
      required: true,
      trim: true,
    },

    instructions: {
      type: String,
      required: true,
    },

    // Sample configuration used during the demo
    demoData: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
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
