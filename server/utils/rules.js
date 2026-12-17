const RISK_FACTORS = {
  book: 0.2,
  calculator: 0.3,
  blazer: 0.25,
  cycle: 0.15,
};

const VALID_CATEGORIES = Object.keys(RISK_FACTORS);

function getRiskFactor(category) {
  if (!(category in RISK_FACTORS)) {
    throw new Error(`Invalid category: ${category}`);
  }
  return RISK_FACTORS[category];
}

function getTrustTier(trustScore) {
  if (trustScore >= 90) {
    return { maxItems: 5, multiplier: 1.0, blocked: false, status: "Normal" };
  }
  if (trustScore >= 60) {
    return { maxItems: 3, multiplier: 1.25, blocked: false, status: "Caution" };
  }
  return { maxItems: 0, multiplier: null, blocked: true, status: "Restricted" };
}

function calculateBaseDeposit(estimatedValue, category) {
  return Math.round(Number(estimatedValue) * getRiskFactor(category));
}

function calculateDepositForUser(baseDeposit, trustScore) {
  const tier = getTrustTier(trustScore);
  if (tier.blocked) {
    return null;
  }
  return Math.round(Number(baseDeposit) * tier.multiplier);
}

function generateHandoverCode() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function clampTrustScore(score) {
  return Math.max(0, Math.min(100, score));
}

function getTrustDelta(condition) {
  if (condition === "good") return 2;
  if (condition === "late") return -10;
  if (condition === "damaged") return -25;
  throw new Error(`Invalid return condition: ${condition}`);
}

module.exports = {
  RISK_FACTORS,
  VALID_CATEGORIES,
  getRiskFactor,
  getTrustTier,
  calculateBaseDeposit,
  calculateDepositForUser,
  generateHandoverCode,
  clampTrustScore,
  getTrustDelta,
};
