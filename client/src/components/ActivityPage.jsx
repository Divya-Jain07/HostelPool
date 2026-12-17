import { useEffect, useState } from "react";
import api from "../api";
import CardModal from "./CardModal";
import CategoryIcon from "./CategoryIcon";

function statusBadgeClass(status) {
  if (status === "issued" || status === "returned" || status === "cash_refunded") {
    return "badge badge-green";
  }
  if (status === "pending_handover" || status === "awaiting_cash" || status === "cash_refund_due") {
    return "badge badge-amber";
  }
  if (status === "damaged" || status === "late" || status === "forfeited") {
    return "badge badge-red";
  }
  return "badge";
}

export default function ActivityPage({ onUserUpdate }) {
  const [borrows, setBorrows] = useState([]);
  const [lendings, setLendings] = useState([]);
  const [listings, setListings] = useState([]);
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [feedback, setFeedback] = useState("");

  // Per-record form states
  const [codeInputs, setCodeInputs] = useState({});
  const [returnForms, setReturnForms] = useState({});
  const [refundDisputes, setRefundDisputes] = useState({});
  const [selectedRecord, setSelectedRecord] = useState(null);

  const loadActivity = async () => {
    setLoading(true);
    setError("");
    try {
      const [bRes, lRes, mRes] = await Promise.all([
        api.get("/borrow/my-borrows"),
        api.get("/borrow/my-lendings"),
        api.get("/resources/mine"),
      ]);
      setBorrows(bRes.data.records || []);
      setLendings(lRes.data.records || []);
      setListings(mRes.data.resources || []);
    } catch (err) {
      setError(err.response?.data?.error || "Failed to load activity");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadActivity();
  }, []);

  const runAction = async (fn, successMsg) => {
    setError("");
    setFeedback("");
    try {
      await fn();
      setFeedback(successMsg);
      await loadActivity();
      if (onUserUpdate) await onUserUpdate();
    } catch (err) {
      setError(err.response?.data?.error || "Action failed");
    }
  };

  const getReturnForm = (id) =>
    returnForms[id] || { condition: "good", deductionAmount: 0, disputeFlag: false };

  const setReturnField = (id, field, value) => {
    setReturnForms((prev) => ({
      ...prev,
      [id]: { ...getReturnForm(id), [field]: value },
    }));
  };

  if (loading) {
    return <div className="card muted">Loading your borrows and lendings...</div>;
  }

  return (
    <div className="stack">
      {error && <div className="error-box">{error}</div>}
      {feedback && <div className="success-box">{feedback}</div>}

      <div className="filter-pills" style={{ marginTop: 0 }}>
        <button
          type="button"
          className={`pill-btn ${filter === "all" ? "active-blue" : ""}`}
          onClick={() => setFilter("all")}
        >
          All ({borrows.length + lendings.length + listings.length})
        </button>
        <button
          type="button"
          className={`pill-btn ${filter === "borrows" ? "active-pink" : ""}`}
          onClick={() => setFilter("borrows")}
        >
          My Borrows ({borrows.length})
        </button>
        <button
          type="button"
          className={`pill-btn ${filter === "lendings" ? "active-blue" : ""}`}
          onClick={() => setFilter("lendings")}
        >
          My Lendings ({lendings.length})
        </button>
        <button
          type="button"
          className={`pill-btn ${filter === "listings" ? "active-pink" : ""}`}
          onClick={() => setFilter("listings")}
        >
          My Listed Items ({listings.length})
        </button>
      </div>

      {(filter === "all" || filter === "borrows") && (
      <div>
        <h3 style={{ marginBottom: 10 }}>My Borrows ({borrows.length})</h3>
        {borrows.length === 0 ? (
          <div className="card muted">You haven't borrowed any items yet.</div>
        ) : (
          <div className="stack">
            {borrows.map((rec) => (
              <div
                key={rec._id}
                className="card card-clickable stack"
                onClick={() => setSelectedRecord({ role: "borrower", rec })}
              >
                <div className="between">
                  <strong>{rec.resourceId?.name || "Item"}</strong>
                  <div className="row">
                    <span className={statusBadgeClass(rec.status)}>{rec.status}</span>
                    <span className={statusBadgeClass(rec.depositStatus)}>
                      {rec.depositStatus}
                    </span>
                  </div>
                </div>

                <div className="muted">
                  Lender: {rec.ownerId?.name} ({rec.ownerId?.hostelBlock} -{" "}
                  {rec.ownerId?.roomNumber}) | Deposit Held: ₹{rec.depositHeld}
                  {rec.dueDate && ` | Due: ${new Date(rec.dueDate).toLocaleDateString()}`}
                </div>

                {rec.status === "pending_handover" && (
                  <div className="between" style={{ flexWrap: "wrap", gap: 10 }}>
                    <div>
                      Handover Code: <span className="code-box">{rec.handoverCode}</span>{" "}
                      <span className="muted">
                        (Lender cash: {rec.lenderCashConfirmed ? "Confirmed" : "Pending"} | Your
                        item receipt: {rec.borrowerItemConfirmed ? "Confirmed" : "Pending"})
                      </span>
                    </div>
                    <div className="row" onClick={(e) => e.stopPropagation()}>
                      {!rec.borrowerItemConfirmed && (
                        <button
                          type="button"
                          className="btn btn-success"
                          onClick={() =>
                            runAction(
                              () => api.post(`/borrow/${rec._id}/confirm-receive`),
                              "Item receipt confirmed!"
                            )
                          }
                        >
                          Confirm Item Received
                        </button>
                      )}
                      {!rec.lenderCashConfirmed && (
                        <button
                          type="button"
                          className="btn btn-danger"
                          onClick={() =>
                            runAction(
                              () => api.post(`/borrow/${rec._id}/cancel`),
                              "Borrow cancelled and stock restored."
                            )
                          }
                        >
                          Cancel
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {rec.depositStatus === "cash_refund_due" && (
                  <div className="between" style={{ flexWrap: "wrap", gap: 10 }}>
                    <div>
                      Refund Due: <strong>₹{rec.refundAmount}</strong>
                      {rec.deductionAmount > 0 && (
                        <span className="muted"> (Deducted: ₹{rec.deductionAmount})</span>
                      )}
                    </div>
                    <div className="row" onClick={(e) => e.stopPropagation()}>
                      <label style={{ display: "flex", alignItems: "center", gap: 6, margin: 0 }}>
                        <input
                          type="checkbox"
                          style={{ width: "auto" }}
                          checked={Boolean(refundDisputes[rec._id])}
                          onChange={(e) =>
                            setRefundDisputes((p) => ({ ...p, [rec._id]: e.target.checked }))
                          }
                        />
                        Flag dispute
                      </label>
                      <button
                        type="button"
                        className="btn btn-success"
                        onClick={() =>
                          runAction(
                            () =>
                              api.post(`/borrow/${rec._id}/confirm-refund`, {
                                needsReview: Boolean(refundDisputes[rec._id]),
                              }),
                            "Cash refund confirmed!"
                          )
                        }
                      >
                        Confirm Cash Refunded
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
      )}

      {(filter === "all" || filter === "lendings") && (
      <div>
        <h3 style={{ marginBottom: 10 }}>My Lendings ({lendings.length})</h3>
        {lendings.length === 0 ? (
          <div className="card muted">No one has borrowed your listed items yet.</div>
        ) : (
          <div className="stack">
            {lendings.map((rec) => {
              const rForm = getReturnForm(rec._id);
              return (
                <div
                  key={rec._id}
                  className="card card-clickable stack"
                  onClick={() => setSelectedRecord({ role: "lender", rec })}
                >
                  <div className="between">
                    <strong>{rec.resourceId?.name || "Item"}</strong>
                    <div className="row">
                      <span className={statusBadgeClass(rec.status)}>{rec.status}</span>
                      <span className={statusBadgeClass(rec.depositStatus)}>
                        {rec.depositStatus}
                      </span>
                    </div>
                  </div>

                  <div className="muted">
                    Borrower: {rec.borrowerId?.name} ({rec.borrowerId?.hostelBlock} -{" "}
                    {rec.borrowerId?.roomNumber}, Trust: {rec.borrowerId?.trustScore}) | Deposit: ₹
                    {rec.depositHeld}
                  </div>

                  {rec.status === "pending_handover" && (
                    <div className="between" style={{ flexWrap: "wrap", gap: 10 }}>
                      <span className="muted">
                        Cash: {rec.lenderCashConfirmed ? "Confirmed" : "Awaiting"} | Borrower item
                        receipt: {rec.borrowerItemConfirmed ? "Confirmed" : "Pending"}
                      </span>
                      <div className="row" onClick={(e) => e.stopPropagation()}>
                        {!rec.lenderCashConfirmed && (
                          <>
                            <input
                              style={{ width: 140 }}
                              placeholder="4-digit code"
                              value={codeInputs[rec._id] || ""}
                              onChange={(e) =>
                                setCodeInputs((p) => ({ ...p, [rec._id]: e.target.value }))
                              }
                            />
                            <button
                              type="button"
                              className="btn btn-success"
                              onClick={() =>
                                runAction(
                                  () =>
                                    api.post(`/borrow/${rec._id}/confirm-cash`, {
                                      handoverCode: codeInputs[rec._id] || "",
                                    }),
                                  "Cash deposit confirmed!"
                                )
                              }
                            >
                              Confirm Cash Received
                            </button>
                          </>
                        )}
                        {!rec.lenderCashConfirmed && (
                          <button
                            type="button"
                            className="btn btn-danger"
                            onClick={() =>
                              runAction(
                                () => api.post(`/borrow/${rec._id}/cancel`),
                                "Borrow cancelled."
                              )
                            }
                          >
                            Cancel
                          </button>
                        )}
                      </div>
                    </div>
                  )}

                  {rec.status === "issued" && (
                    <div
                      className="row"
                      style={{ alignItems: "flex-end" }}
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div style={{ flex: "1 1 140px" }}>
                        <label>Return Condition</label>
                        <select
                          value={rForm.condition}
                          onChange={(e) => setReturnField(rec._id, "condition", e.target.value)}
                        >
                          <option value="good">Good (+2 trust)</option>
                          <option value="late">Late (-10 trust)</option>
                          <option value="damaged">Damaged (-25 trust)</option>
                        </select>
                      </div>
                      <div style={{ flex: "1 1 120px" }}>
                        <label>Deduction (₹)</label>
                        <input
                          type="number"
                          min="0"
                          max={rec.depositHeld}
                          value={rForm.deductionAmount}
                          onChange={(e) =>
                            setReturnField(rec._id, "deductionAmount", e.target.value)
                          }
                        />
                      </div>
                      <label style={{ display: "flex", alignItems: "center", gap: 6, margin: "0 6px 8px" }}>
                        <input
                          type="checkbox"
                          style={{ width: "auto" }}
                          checked={Boolean(rForm.disputeFlag)}
                          onChange={(e) =>
                            setReturnField(rec._id, "disputeFlag", e.target.checked)
                          }
                        />
                        Needs review
                      </label>
                      <button
                        type="button"
                        className="btn"
                        onClick={() =>
                          runAction(
                            () =>
                              api.post(`/borrow/${rec._id}/return`, {
                                condition: rForm.condition,
                                deductionAmount: Number(rForm.deductionAmount) || 0,
                                disputeFlag: Boolean(rForm.disputeFlag),
                              }),
                            "Return processed!"
                          )
                        }
                      >
                        Process Return
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
      )}

      {(filter === "all" || filter === "listings") && (
        <div>
          <h3 style={{ marginBottom: 10 }}>My Listed Items ({listings.length})</h3>
          {listings.length === 0 ? (
            <div className="card muted">You haven't listed any items yet.</div>
          ) : (
            <div className="grid">
              {listings.map((item) => (
                <div
                  key={item._id}
                  className="card card-clickable stack"
                  onClick={() => setSelectedRecord({ role: "listing", item })}
                >
                  <div className="between">
                    <strong>{item.name}</strong>
                    <span className="badge">{item.category}</span>
                  </div>
                  <div className="muted">{item.description}</div>
                  <div className="between" style={{ fontSize: "0.9rem" }}>
                    <span>Base Deposit: ₹{item.depositAmount}</span>
                    <span>
                      Stock: <strong>{item.availableCount}</strong> | {item.recommendedDays}d
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      <CardModal isOpen={Boolean(selectedRecord)} onClose={() => setSelectedRecord(null)}>
        {selectedRecord && selectedRecord.role === "listing" ? (() => {
          const { item } = selectedRecord;
          return (
            <div className="modal-product-layout">
              <div className="modal-media">
                {item.photoUrl ? (
                  <img src={item.photoUrl} alt={item.name} />
                ) : (
                  <CategoryIcon category={item.category || "book"} size={84} />
                )}
              </div>
              <div className="stack" style={{ paddingRight: 18 }}>
                <div className="row">
                  <span className="badge">{item.category}</span>
                  <span className="badge badge-blue">Your Listed Item</span>
                </div>
                <h2 style={{ margin: 0, fontSize: "1.45rem" }}>{item.name}</h2>
                <p style={{ margin: 0, color: "#4b5c70" }}>{item.description}</p>
                <div
                  className="card stack"
                  style={{ background: "var(--bg)", borderColor: "var(--blue-surface)" }}
                >
                  <div>
                    <strong>Estimated Value:</strong> ₹{item.estimatedValue}
                  </div>
                  <div>
                    <strong>Base Cash Deposit:</strong> ₹{item.depositAmount}
                  </div>
                  <div>
                    <strong>Available Stock:</strong> {item.availableCount} |{" "}
                    <strong>Recommended Duration:</strong> {item.recommendedDays} days
                  </div>
                </div>
              </div>
            </div>
          );
        })() : selectedRecord && (() => {
          const { role, rec } = selectedRecord;
          const res = rec.resourceId || {};
          return (
            <div className="modal-product-layout">
              <div className={`modal-media ${role === "borrower" ? "" : "pink"}`}>
                {res.photoUrl ? (
                  <img src={res.photoUrl} alt={res.name} />
                ) : (
                  <CategoryIcon category={res.category || "book"} size={84} />
                )}
              </div>

              <div className="stack" style={{ paddingRight: 18 }}>
                <div className="row">
                  <span className="badge">{res.category || "item"}</span>
                  <span className={statusBadgeClass(rec.status)}>{rec.status}</span>
                  <span className={statusBadgeClass(rec.depositStatus)}>{rec.depositStatus}</span>
                </div>
                <h2 style={{ margin: 0, fontSize: "1.45rem" }}>{res.name || "Item"}</h2>
                <div
                  className="card stack"
                  style={{ background: "var(--bg)", borderColor: "var(--blue-surface)" }}
                >
                  {role === "borrower" ? (
                    <div>
                      <strong>Lender:</strong> {rec.ownerId?.name} ({rec.ownerId?.collegeId}) —{" "}
                      {rec.ownerId?.hostelBlock}, Room {rec.ownerId?.roomNumber}
                    </div>
                  ) : (
                    <div>
                      <strong>Borrower:</strong> {rec.borrowerId?.name} ({rec.borrowerId?.collegeId})
                      — {rec.borrowerId?.hostelBlock}, Room {rec.borrowerId?.roomNumber} (Trust:{" "}
                      {rec.borrowerId?.trustScore})
                    </div>
                  )}
                  {role === "borrower" && (
                    <div>
                      <strong>Handover Code:</strong>{" "}
                      <span className="code-box">{rec.handoverCode}</span>
                    </div>
                  )}
                  <div>
                    <strong>Deposit Held:</strong> ₹{rec.depositHeld} |{" "}
                    <strong>Deduction:</strong> ₹{rec.deductionAmount || 0} |{" "}
                    <strong>Refund:</strong> ₹{rec.refundAmount || 0}
                  </div>
                  <div>
                    <strong>Lender Cash Confirmed:</strong>{" "}
                    {rec.lenderCashConfirmed ? "Yes" : "No"} |{" "}
                    <strong>Borrower Item Confirmed:</strong>{" "}
                    {rec.borrowerItemConfirmed ? "Yes" : "No"}
                  </div>
                  {rec.issueDate && (
                    <div>
                      <strong>Issued:</strong> {new Date(rec.issueDate).toLocaleString()}
                    </div>
                  )}
                  {rec.dueDate && (
                    <div>
                      <strong>Due:</strong> {new Date(rec.dueDate).toLocaleString()}
                    </div>
                  )}
                  {rec.returnDate && (
                    <div>
                      <strong>Returned:</strong> {new Date(rec.returnDate).toLocaleString()}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })()}
      </CardModal>
    </div>
  );
}
