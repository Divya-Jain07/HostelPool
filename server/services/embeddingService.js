const EMBEDDING_DIM = 256;
const EMBEDDING_TIMEOUT_MS = 2500;

function normalizeVector(vec) {
  const truncated = vec.slice(0, EMBEDDING_DIM);
  const norm = Math.sqrt(truncated.reduce((sum, val) => sum + val * val, 0));
  if (!norm || !Number.isFinite(norm)) {
    return null;
  }
  return truncated.map((val) => val / norm);
}

/**
 * Generates a 256-dim L2-normalized embedding via Gemini API.
 * Returns null on missing key, timeout, or API error so callers fall back cleanly.
 */
async function getEmbedding(text, taskType = "Document") {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || !text || !text.trim()) {
    return null;
  }

  const model = process.env.GEMINI_EMBEDDING_MODEL || "gemini-embedding-001";
  const geminiTaskType =
    taskType === "SearchQuery" ? "RETRIEVAL_QUERY" : "RETRIEVAL_DOCUMENT";

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), EMBEDDING_TIMEOUT_MS);

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:embedContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          model: `models/${model}`,
          content: {
            parts: [{ text: text.trim() }],
          },
          taskType: geminiTaskType,
          outputDimensionality: EMBEDDING_DIM,
        }),
      }
    );

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    const values = data?.embedding?.values;
    if (!Array.isArray(values) || values.length < EMBEDDING_DIM) {
      return null;
    }

    return normalizeVector(values);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecA.length !== vecB.length) {
    return 0;
  }
  let dot = 0;
  for (let i = 0; i < vecA.length; i += 1) {
    dot += vecA[i] * vecB[i];
  }
  return dot;
}

module.exports = {
  EMBEDDING_DIM,
  getEmbedding,
  cosineSimilarity,
};
