import { useEffect, useState } from "react";
import api from "../api";
import CardModal from "./CardModal";
import CategoryIcon from "./CategoryIcon";

const CATEGORY_PILLS = [
  { id: "all", label: "All items" },
  { id: "book", label: "Books" },
  { id: "calculator", label: "Calculators" },
  { id: "blazer", label: "Blazers" },
  { id: "cycle", label: "Cycles" },
];

export default function MarketplacePage({ user, onBorrowSuccess, onGoToList }) {
  const [resources, setResources] = useState([]);
  const [searchMode, setSearchMode] = useState("browse");
  const [q, setQ] = useState("");
  const [category, setCategory] = useState("all");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [loading, setLoading] = useState(false);
  const [borrowingId, setBorrowingId] = useState(null);
  const [selectedItem, setSelectedItem] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const fetchResources = async (searchQuery = q, cat = category, avail = availableOnly) => {
    setLoading(true);
    setError("");
    try {
      const { data } = await api.get("/resources", {
        params: {
          q: searchQuery,
          category: cat,
          availableOnly: avail ? "true" : "",
        },
      });
      setResources(data.resources || []);
      setSearchMode(data.searchMode || "browse");
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load resources");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchResources("", category, availableOnly);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [category, availableOnly]);

  const handleSearch = (e) => {
    e.preventDefault();
    fetchResources(q, category, availableOnly);
  };

  const handleBorrow = async (resourceId) => {
    setBorrowingId(resourceId);
    setError("");
    setMessage("");
    try {
      const { data } = await api.post(`/borrow/${resourceId}`);
      setMessage(
        `Borrow requested! Handover code: ${data.record.handoverCode} (check My Items)`
      );
      await fetchResources(q, category, availableOnly);
      if (onBorrowSuccess) await onBorrowSuccess();
      return true;
    } catch (err) {
      setError(err.response?.data?.error || "Could not borrow item");
      return false;
    } finally {
      setBorrowingId(null);
    }
  };

  const tierBlocked = user?.trustTier?.blocked;
  const limitReached =
    user?.trustTier && user.activeBorrowCount >= user.trustTier.maxItems;

  return (
    <div className="stack">
      <div className="hero">
        <h1 className="hero-title">
          Your campus,
          <br />
          <span className="hero-accent">a little more connected.</span>
        </h1>
        <p className="hero-subtitle">
          Borrow, lend and share with your hostel community.
        </p>
      </div>

      <form onSubmit={handleSearch} className="search-bar">
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ opacity: 0.6, flexShrink: 0 }}
        >
          <circle cx="11" cy="11" r="8" />
          <line x1="21" y1="21" x2="16.65" y2="16.65" />
        </svg>
        <input
          placeholder="Find something you need (e.g. 'formal coat for interview', 'exam calc')..."
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <button type="submit" className="btn" disabled={loading}>
          {loading ? "Searching..." : "Search"}
        </button>
      </form>

      <div className="between" style={{ flexWrap: "wrap", gap: 10 }}>
        <div className="filter-pills" style={{ marginTop: 0 }}>
          {CATEGORY_PILLS.map((pill, idx) => {
            const isActive = category === pill.id;
            const activeClass = idx % 2 === 0 ? "active-blue" : "active-pink";
            return (
              <button
                key={pill.id}
                type="button"
                className={`pill-btn ${isActive ? activeClass : ""}`}
                onClick={() => setCategory(pill.id)}
              >
                {pill.label}
              </button>
            );
          })}
          <label
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              margin: "0 0 0 6px",
              cursor: "pointer",
              fontWeight: 500,
            }}
          >
            <input
              type="checkbox"
              style={{ width: "auto" }}
              checked={availableOnly}
              onChange={(e) => setAvailableOnly(e.target.checked)}
            />
            Available only
          </label>
        </div>

        <div className="row">
          {searchMode === "semantic" && (
            <span className="badge badge-blue">Semantic match</span>
          )}
          {searchMode === "keyword" && (
            <span className="badge badge-amber">Keyword match</span>
          )}
        </div>
      </div>

      {error && <div className="error-box">{error}</div>}
      {message && <div className="success-box">{message}</div>}

      {tierBlocked && (
        <div className="error-box">
          Your trust score ({user.trustScore}) is below 60. Borrowing is currently restricted.
        </div>
      )}

      {resources.length === 0 && !loading ? (
        <div className="card muted">No items match your filter.</div>
      ) : (
        <div className="grid">
          {resources.map((item, idx) => {
            const isOwner =
              item.ownerId?._id === user.id || item.ownerId === user.id;
            const outOfStock = item.availableCount <= 0;
            const tone = idx % 2 === 0 ? "blue" : "pink";

            return (
              <div
                key={item._id}
                className="card card-clickable stack"
                onClick={() => setSelectedItem({ item, tone })}
              >
                <div className={`card-banner ${tone}`}>
                  {item.photoUrl ? (
                    <img src={item.photoUrl} alt={item.name} />
                  ) : (
                    <CategoryIcon category={item.category} size={46} />
                  )}
                </div>

                <div className="between">
                  <strong style={{ fontSize: "1.05rem" }}>{item.name}</strong>
                  {typeof item.matchScore === "number" && (
                    <span className="badge badge-blue">
                      {(item.matchScore * 100).toFixed(0)}% match
                    </span>
                  )}
                </div>

                <div className="between">
                  <span className="muted">
                    {isOwner
                      ? "Your listing"
                      : outOfStock
                        ? "Out of stock"
                        : "Available to borrow"}
                  </span>
                  <span style={{ fontWeight: 600, fontSize: "0.9rem" }}>
                    {item.userDepositAmount !== null
                      ? `₹${item.userDepositAmount} deposit`
                      : "Blocked"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {onGoToList && (
        <button type="button" className="btn cta-wide" onClick={onGoToList}>
          List a resource
        </button>
      )}

      <CardModal isOpen={Boolean(selectedItem)} onClose={() => setSelectedItem(null)}>
        {selectedItem && (() => {
          const { item, tone } = selectedItem;
          const isOwner =
            item.ownerId?._id === user.id || item.ownerId === user.id;
          const outOfStock = item.availableCount <= 0;
          const disabled =
            isOwner ||
            outOfStock ||
            tierBlocked ||
            limitReached ||
            borrowingId === item._id;

          return (
            <div className="modal-product-layout">
              <div className={`modal-media ${tone}`}>
                {item.photoUrl ? (
                  <img src={item.photoUrl} alt={item.name} />
                ) : (
                  <CategoryIcon category={item.category} size={84} />
                )}
              </div>

              <div className="stack" style={{ paddingRight: 18 }}>
                <div className="row">
                  <span className="badge">{item.category}</span>
                  {typeof item.matchScore === "number" && (
                    <span className="badge badge-blue">
                      Semantic match: {(item.matchScore * 100).toFixed(0)}%
                    </span>
                  )}
                </div>

                <h2 style={{ margin: 0, fontSize: "1.45rem" }}>{item.name}</h2>
                <p style={{ margin: 0, color: "#4b5c70" }}>{item.description}</p>

                <div
                  className="card stack"
                  style={{ background: "var(--bg)", borderColor: "var(--blue-surface)" }}
                >
                  <div>
                    <strong>Owner:</strong> {item.ownerId?.name || "Student"} (
                    {item.ownerId?.collegeId}) — {item.ownerId?.hostelBlock}, Room{" "}
                    {item.ownerId?.roomNumber}
                  </div>
                  <div>
                    <strong>Estimated Value:</strong> ₹{item.estimatedValue}
                  </div>
                  <div>
                    <strong>Base Deposit:</strong> ₹{item.depositAmount} |{" "}
                    <strong>Your Cash Deposit:</strong>{" "}
                    {item.userDepositAmount !== null
                      ? `₹${item.userDepositAmount}`
                      : "Blocked"}
                  </div>
                  <div>
                    <strong>Available Stock:</strong> {item.availableCount} |{" "}
                    <strong>Recommended Duration:</strong> {item.recommendedDays} days
                  </div>
                </div>

                {error && <div className="error-box" style={{ marginBottom: 0 }}>{error}</div>}

                <button
                  type="button"
                  className="btn"
                  style={{ padding: "12px 18px", fontSize: "1rem" }}
                  disabled={disabled}
                  onClick={async () => {
                    const ok = await handleBorrow(item._id);
                    if (ok) setSelectedItem(null);
                  }}
                >
                  {borrowingId === item._id
                    ? "Requesting..."
                    : isOwner
                      ? "Your Listing"
                      : outOfStock
                        ? "Out of Stock"
                        : limitReached
                          ? "Borrow Limit Reached"
                          : "Borrow (Cash Deposit)"}
                </button>
              </div>
            </div>
          );
        })()}
      </CardModal>
    </div>
  );
}
