const mongoose = require("mongoose");

const borrowRecordSchema = new mongoose.Schema(
  {
    resourceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Resource",
      required: true,
    },
    borrowerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    handoverCode: {
      type: String,
      required: true,
    },
    lenderCashConfirmed: {
      type: Boolean,
      default: false,
    },
    borrowerItemConfirmed: {
      type: Boolean,
      default: false,
    },
    cashConfirmedAt: {
      type: Date,
      default: null,
    },
    borrowerConfirmedAt: {
      type: Date,
      default: null,
    },
    issueDate: {
      type: Date,
      default: null,
    },
    dueDate: {
      type: Date,
      default: null,
    },
    returnDate: {
      type: Date,
      default: null,
    },
    depositHeld: {
      type: Number,
      required: true,
      min: 0,
    },
    deductionAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    refundAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    status: {
      type: String,
      enum: ["pending_handover", "issued", "returned", "damaged", "late", "cancelled"],
      default: "pending_handover",
    },
    depositStatus: {
      type: String,
      enum: [
        "awaiting_cash",
        "cash_held",
        "cash_refund_due",
        "cash_refunded",
        "partially_deducted",
        "forfeited",
        "cancelled",
      ],
      default: "awaiting_cash",
    },
    needsReview: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("BorrowRecord", borrowRecordSchema);
