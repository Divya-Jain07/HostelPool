const mongoose = require("mongoose");

const resourceSchema = new mongoose.Schema(
  {
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    resourceType: {
      type: String,
      enum: ["physical"],
      default: "physical",
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ["book", "calculator", "blazer", "cycle"],
      required: true,
    },
    description: {
      type: String,
      required: true,
      trim: true,
    },
    photoUrl: {
      type: String,
      default: "",
      trim: true,
    },
    recommendedDays: {
      type: Number,
      required: true,
      min: 1,
    },
    availableCount: {
      type: Number,
      required: true,
      min: 0,
    },
    estimatedValue: {
      type: Number,
      required: true,
      min: 0,
    },
    depositAmount: {
      type: Number,
      required: true,
      min: 0,
    },
    embedding: {
      type: [Number],
      default: [],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Resource", resourceSchema);
