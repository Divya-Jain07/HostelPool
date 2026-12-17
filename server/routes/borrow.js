const express = require("express");
const Resource = require("../models/Resource");
const User = require("../models/User");
const BorrowRecord = require("../models/BorrowRecord");
const authMiddleware = require("../middleware/auth");
const {
  getTrustTier,
  calculateDepositForUser,
  generateHandoverCode,
  clampTrustScore,
  getTrustDelta,
} = require("../utils/rules");

const router = express.Router();

router.use(authMiddleware);

router.get("/my-borrows", async (req, res) => {
  try {
    const records = await BorrowRecord.find({ borrowerId: req.user._id })
      .populate("resourceId", "name category photoUrl recommendedDays estimatedValue depositAmount")
      .populate("ownerId", "name collegeId hostelBlock roomNumber")
      .sort({ createdAt: -1 });
    return res.json({ records });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to fetch borrows" });
  }
});

router.get("/my-lendings", async (req, res) => {
  try {
    const records = await BorrowRecord.find({ ownerId: req.user._id })
      .populate("resourceId", "name category photoUrl recommendedDays estimatedValue depositAmount")
      .populate("borrowerId", "name collegeId hostelBlock roomNumber trustScore")
      .sort({ createdAt: -1 });
    return res.json({ records });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to fetch lendings" });
  }
});

router.post("/:resourceId", async (req, res) => {
  try {
    const resource = await Resource.findById(req.params.resourceId);
    if (!resource) {
      return res.status(404).json({ error: "Resource not found" });
    }

    if (resource.ownerId.equals(req.user._id)) {
      return res.status(400).json({ error: "Cannot borrow your own item" });
    }

    const tier = getTrustTier(req.user.trustScore);
    if (tier.blocked) {
      return res.status(400).json({ error: "Trust score too low (< 60); borrowing restricted" });
    }

    const updatedUser = await User.findOneAndUpdate(
      { _id: req.user._id, activeBorrowCount: { $lt: tier.maxItems } },
      { $inc: { activeBorrowCount: 1 } },
      { new: true }
    );

    if (!updatedUser) {
      return res.status(400).json({
        error: `Borrow limit reached (max ${tier.maxItems} active items for ${tier.status} tier)`,
      });
    }

    const updatedResource = await Resource.findOneAndUpdate(
      { _id: resource._id, availableCount: { $gt: 0 } },
      { $inc: { availableCount: -1 } },
      { new: true }
    );

    if (!updatedResource) {
      await User.findByIdAndUpdate(req.user._id, { $inc: { activeBorrowCount: -1 } });
      return res.status(400).json({ error: "Item is currently out of stock" });
    }

    const depositHeld = calculateDepositForUser(resource.depositAmount, req.user.trustScore);

    try {
      const record = await BorrowRecord.create({
        resourceId: resource._id,
        borrowerId: req.user._id,
        ownerId: resource.ownerId,
        handoverCode: generateHandoverCode(),
        depositHeld,
        status: "pending_handover",
        depositStatus: "awaiting_cash",
      });

      return res.status(201).json({ record });
    } catch (createErr) {
      await Resource.findByIdAndUpdate(resource._id, { $inc: { availableCount: 1 } });
      await User.findByIdAndUpdate(req.user._id, { $inc: { activeBorrowCount: -1 } });
      throw createErr;
    }
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to create borrow request" });
  }
});

router.post("/:borrowId/cancel", async (req, res) => {
  try {
    const existing = await BorrowRecord.findById(req.params.borrowId);
    if (!existing) {
      return res.status(404).json({ error: "Borrow record not found" });
    }

    const isParticipant =
      existing.borrowerId.equals(req.user._id) || existing.ownerId.equals(req.user._id);
    if (!isParticipant) {
      return res.status(403).json({ error: "Not authorized to cancel this borrow" });
    }

    if (existing.lenderCashConfirmed) {
      return res.status(400).json({ error: "Cannot cancel after cash deposit is confirmed" });
    }

    const cancelled = await BorrowRecord.findOneAndUpdate(
      { _id: existing._id, status: "pending_handover", lenderCashConfirmed: false },
      { status: "cancelled", depositStatus: "cancelled" },
      { new: true }
    );

    if (!cancelled) {
      return res.status(400).json({ error: "Only pending_handover borrows before cash confirmation can be cancelled" });
    }

    await Resource.findByIdAndUpdate(existing.resourceId, { $inc: { availableCount: 1 } });
    await User.findByIdAndUpdate(existing.borrowerId, { $inc: { activeBorrowCount: -1 } });

    return res.json({ record: cancelled });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to cancel borrow" });
  }
});

router.post("/:borrowId/confirm-cash", async (req, res) => {
  try {
    const { handoverCode } = req.body;
    const record = await BorrowRecord.findById(req.params.borrowId).populate(
      "resourceId",
      "recommendedDays"
    );

    if (!record) {
      return res.status(404).json({ error: "Borrow record not found" });
    }

    if (!record.ownerId.equals(req.user._id)) {
      return res.status(403).json({ error: "Only the lender can confirm cash receipt" });
    }

    if (record.status !== "pending_handover" || record.lenderCashConfirmed) {
      return res.status(400).json({ error: "Cash handover already confirmed or invalid state" });
    }

    if (String(handoverCode || "").trim() !== record.handoverCode) {
      return res.status(400).json({ error: "Invalid handover code" });
    }

    const now = new Date();
    const update = {
      lenderCashConfirmed: true,
      cashConfirmedAt: now,
      depositStatus: "cash_held",
    };

    if (record.borrowerItemConfirmed) {
      const days = record.resourceId?.recommendedDays || 1;
      update.status = "issued";
      update.issueDate = now;
      update.dueDate = new Date(now.getTime() + days * 86400000);
    }

    const updated = await BorrowRecord.findOneAndUpdate(
      { _id: record._id, status: "pending_handover", lenderCashConfirmed: false },
      update,
      { new: true }
    );

    if (!updated) {
      return res.status(400).json({ error: "Cash handover already processed" });
    }

    return res.json({ record: updated });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to confirm cash" });
  }
});

router.post("/:borrowId/confirm-receive", async (req, res) => {
  try {
    const record = await BorrowRecord.findById(req.params.borrowId).populate(
      "resourceId",
      "recommendedDays"
    );

    if (!record) {
      return res.status(404).json({ error: "Borrow record not found" });
    }

    if (!record.borrowerId.equals(req.user._id)) {
      return res.status(403).json({ error: "Only the borrower can confirm item receipt" });
    }

    if (record.status !== "pending_handover" || record.borrowerItemConfirmed) {
      return res.status(400).json({ error: "Item receipt already confirmed or invalid state" });
    }

    const now = new Date();
    const update = {
      borrowerItemConfirmed: true,
      borrowerConfirmedAt: now,
    };

    if (record.lenderCashConfirmed) {
      const days = record.resourceId?.recommendedDays || 1;
      update.status = "issued";
      update.issueDate = now;
      update.dueDate = new Date(now.getTime() + days * 86400000);
    }

    const updated = await BorrowRecord.findOneAndUpdate(
      { _id: record._id, status: "pending_handover", borrowerItemConfirmed: false },
      update,
      { new: true }
    );

    if (!updated) {
      return res.status(400).json({ error: "Item receipt already processed" });
    }

    return res.json({ record: updated });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to confirm item receipt" });
  }
});

router.post("/:borrowId/return", async (req, res) => {
  try {
    const { condition, deductionAmount = 0, disputeFlag = false } = req.body;
    if (!["good", "damaged", "late"].includes(condition)) {
      return res.status(400).json({ error: "condition must be 'good', 'damaged', or 'late'" });
    }

    const existing = await BorrowRecord.findById(req.params.borrowId);
    if (!existing) {
      return res.status(404).json({ error: "Borrow record not found" });
    }

    if (!existing.ownerId.equals(req.user._id)) {
      return res.status(403).json({ error: "Only the lender can process returns" });
    }

    if (existing.status !== "issued") {
      return res.status(400).json({ error: "Item is not currently issued" });
    }

    const now = new Date();
    const isOverdue = existing.dueDate && now > existing.dueDate;
    const effectiveCondition = condition === "good" && isOverdue ? "late" : condition;

    const rawDeduction = Number(deductionAmount);
    const clampedDeduction = Math.min(
      existing.depositHeld,
      Math.max(0, Number.isFinite(rawDeduction) ? Math.round(rawDeduction) : 0)
    );
    const refundAmount = Math.max(0, existing.depositHeld - clampedDeduction);

    const nextStatus = effectiveCondition === "good" ? "returned" : effectiveCondition;
    const nextDepositStatus = refundAmount === 0 ? "forfeited" : "cash_refund_due";

    const updated = await BorrowRecord.findOneAndUpdate(
      { _id: existing._id, status: "issued" },
      {
        status: nextStatus,
        returnDate: now,
        deductionAmount: clampedDeduction,
        refundAmount,
        depositStatus: nextDepositStatus,
        needsReview: Boolean(disputeFlag),
      },
      { new: true }
    );

    if (!updated) {
      return res.status(400).json({ error: "Return already processed" });
    }

    if (effectiveCondition === "good") {
      await Resource.findByIdAndUpdate(existing.resourceId, { $inc: { availableCount: 1 } });
    }

    const borrower = await User.findById(existing.borrowerId);
    if (borrower) {
      borrower.activeBorrowCount = Math.max(0, borrower.activeBorrowCount - 1);
      borrower.trustScore = clampTrustScore(
        borrower.trustScore + getTrustDelta(effectiveCondition)
      );
      await borrower.save();
    }

    return res.json({ record: updated });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to process return" });
  }
});

router.post("/:borrowId/confirm-refund", async (req, res) => {
  try {
    const { needsReview = false } = req.body || {};
    const existing = await BorrowRecord.findById(req.params.borrowId);
    if (!existing) {
      return res.status(404).json({ error: "Borrow record not found" });
    }

    if (!existing.borrowerId.equals(req.user._id)) {
      return res.status(403).json({ error: "Only the borrower can confirm cash refund" });
    }

    if (existing.depositStatus !== "cash_refund_due") {
      return res.status(400).json({ error: "No cash refund is currently due" });
    }

    const nextDepositStatus =
      existing.deductionAmount > 0 ? "partially_deducted" : "cash_refunded";

    const updated = await BorrowRecord.findOneAndUpdate(
      { _id: existing._id, depositStatus: "cash_refund_due" },
      {
        depositStatus: nextDepositStatus,
        needsReview: existing.needsReview || Boolean(needsReview),
      },
      { new: true }
    );

    if (!updated) {
      return res.status(400).json({ error: "Refund already confirmed" });
    }

    return res.json({ record: updated });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to confirm refund" });
  }
});

module.exports = router;
