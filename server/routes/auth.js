const express = require("express");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const authMiddleware = require("../middleware/auth");
const { getTrustTier } = require("../utils/rules");

const router = express.Router();

function formatUserResponse(user) {
  return {
    id: user._id,
    collegeId: user.collegeId,
    name: user.name,
    hostelBlock: user.hostelBlock,
    roomNumber: user.roomNumber,
    activeBorrowCount: user.activeBorrowCount,
    trustScore: user.trustScore,
    trustTier: getTrustTier(user.trustScore),
  };
}

function signToken(userId) {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "7d" });
}

router.post("/register", async (req, res) => {
  try {
    const { collegeId, name, hostelBlock, roomNumber, password } = req.body;
    if (!collegeId || !name || !hostelBlock || !roomNumber || !password) {
      return res.status(400).json({ error: "All fields are required" });
    }

    const existing = await User.findOne({ collegeId: collegeId.trim() });
    if (existing) {
      return res.status(409).json({ error: "College ID already registered" });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await User.create({
      collegeId: collegeId.trim(),
      name: name.trim(),
      hostelBlock: hostelBlock.trim(),
      roomNumber: roomNumber.trim(),
      passwordHash,
    });

    const token = signToken(user._id);
    return res.status(201).json({ token, user: formatUserResponse(user) });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Registration failed" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { collegeId, password } = req.body;
    if (!collegeId || !password) {
      return res.status(400).json({ error: "collegeId and password are required" });
    }

    const user = await User.findOne({ collegeId: collegeId.trim() });
    if (!user) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = signToken(user._id);
    return res.json({ token, user: formatUserResponse(user) });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Login failed" });
  }
});

router.get("/me", authMiddleware, (req, res) => {
  return res.json({ user: formatUserResponse(req.user) });
});

module.exports = router;
