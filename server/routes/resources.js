const express = require("express");
const Resource = require("../models/Resource");
const authMiddleware = require("../middleware/auth");
const { getEmbedding, cosineSimilarity } = require("../services/embeddingService");
const {
  VALID_CATEGORIES,
  calculateBaseDeposit,
  calculateDepositForUser,
} = require("../utils/rules");

const router = express.Router();

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function serializeResource(resource, userTrustScore, matchScore = null) {
  const obj = resource.toObject ? resource.toObject() : { ...resource };
  delete obj.embedding;
  obj.userDepositAmount = calculateDepositForUser(obj.depositAmount, userTrustScore);
  if (matchScore !== null) {
    obj.matchScore = Number(matchScore.toFixed(4));
  }
  return obj;
}

router.use(authMiddleware);

router.get("/mine", async (req, res) => {
  try {
    const resources = await Resource.find({ ownerId: req.user._id }).sort({
      createdAt: -1,
    });
    return res.json({
      resources: resources.map((r) => serializeResource(r, req.user.trustScore)),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to fetch your listings" });
  }
});

router.get("/", async (req, res) => {
  try {
    const { q = "", category = "", availableOnly = "" } = req.query;
    const filter = { resourceType: "physical" };

    if (category && category !== "all") {
      if (!VALID_CATEGORIES.includes(category)) {
        return res.status(400).json({ error: "Invalid category filter" });
      }
      filter.category = category;
    }

    if (availableOnly === "true") {
      filter.availableCount = { $gt: 0 };
    }

    const queryText = String(q).trim();

    if (!queryText) {
      const resources = await Resource.find(filter)
        .populate("ownerId", "name collegeId hostelBlock roomNumber")
        .sort({ createdAt: -1 });

      return res.json({
        searchMode: "browse",
        resources: resources.map((r) => serializeResource(r, req.user.trustScore)),
      });
    }

    const queryEmbedding = await getEmbedding(queryText, "SearchQuery");
    if (queryEmbedding) {
      const candidates = await Resource.find(filter).populate(
        "ownerId",
        "name collegeId hostelBlock roomNumber"
      );

      const hasEmbeddings = candidates.some(
        (item) => Array.isArray(item.embedding) && item.embedding.length === queryEmbedding.length
      );

      if (hasEmbeddings) {
        const ranked = candidates
          .map((item) => ({
            item,
            score: cosineSimilarity(queryEmbedding, item.embedding),
          }))
          .sort((a, b) => b.score - a.score);

        return res.json({
          searchMode: "semantic",
          resources: ranked.map(({ item, score }) =>
            serializeResource(item, req.user.trustScore, score)
          ),
        });
      }
    }

    const regex = new RegExp(escapeRegex(queryText), "i");
    const keywordFilter = {
      ...filter,
      $or: [{ name: regex }, { description: regex }, { category: regex }],
    };

    const resources = await Resource.find(keywordFilter)
      .populate("ownerId", "name collegeId hostelBlock roomNumber")
      .sort({ createdAt: -1 });

    return res.json({
      searchMode: "keyword",
      resources: resources.map((r) => serializeResource(r, req.user.trustScore)),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to fetch resources" });
  }
});

router.post("/", async (req, res) => {
  try {
    const {
      name,
      category,
      description,
      photoUrl = "",
      recommendedDays,
      availableCount,
      estimatedValue,
    } = req.body;

    if (!name || !category || !description) {
      return res.status(400).json({ error: "name, category, and description are required" });
    }

    if (!VALID_CATEGORIES.includes(category)) {
      return res.status(400).json({ error: `category must be one of: ${VALID_CATEGORIES.join(", ")}` });
    }

    const days = Number(recommendedDays);
    const count = Number(availableCount);
    const value = Number(estimatedValue);

    if (!Number.isFinite(days) || days < 1) {
      return res.status(400).json({ error: "recommendedDays must be at least 1" });
    }
    if (!Number.isFinite(count) || count < 0) {
      return res.status(400).json({ error: "availableCount must be 0 or greater" });
    }
    if (!Number.isFinite(value) || value < 0) {
      return res.status(400).json({ error: "estimatedValue must be 0 or greater" });
    }

    const depositAmount = calculateBaseDeposit(value, category);
    const embeddingText = `${name.trim()} ${category} ${description.trim()}`;
    const embedding = (await getEmbedding(embeddingText, "Document")) || [];

    const resource = await Resource.create({
      ownerId: req.user._id,
      resourceType: "physical",
      name: name.trim(),
      category,
      description: description.trim(),
      photoUrl: String(photoUrl || "").trim(),
      recommendedDays: days,
      availableCount: count,
      estimatedValue: value,
      depositAmount,
      embedding,
    });

    const populated = await resource.populate("ownerId", "name collegeId hostelBlock roomNumber");
    return res.status(201).json({
      resource: serializeResource(populated, req.user.trustScore),
    });
  } catch (err) {
    return res.status(500).json({ error: err.message || "Failed to create resource" });
  }
});

module.exports = router;
