import { useState } from "react";
import api from "../api";

const RISK_FACTORS = {
  book: 0.2,
  calculator: 0.3,
  blazer: 0.25,
  cycle: 0.15,
};

export default function AddItemForm({ onCreated }) {
  const [form, setForm] = useState({
    name: "",
    category: "book",
    description: "",
    photoUrl: "",
    recommendedDays: 3,
    availableCount: 1,
    estimatedValue: 500,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [fileName, setFileName] = useState("");

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const validTypes = ["image/png", "image/jpeg"];
    if (!validTypes.includes(file.type)) {
      setError("Please select a PNG or JPG image file.");
      return;
    }

    if (file.size > 3 * 1024 * 1024) {
      setError("Image file must be under 3 MB.");
      return;
    }

    setError("");
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      setForm((prev) => ({ ...prev, photoUrl: String(reader.result || "") }));
    };
    reader.readAsDataURL(file);
  };

  const previewDeposit = Math.round(
    (Number(form.estimatedValue) || 0) * (RISK_FACTORS[form.category] || 0.2)
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      await api.post("/resources", {
        ...form,
        recommendedDays: Number(form.recommendedDays),
        availableCount: Number(form.availableCount),
        estimatedValue: Number(form.estimatedValue),
      });
      setSuccess("Item listed! Generating semantic embedding and added to Marketplace.");
      setForm({
        name: "",
        category: "book",
        description: "",
        photoUrl: "",
        recommendedDays: 3,
        availableCount: 1,
        estimatedValue: 500,
      });
      setFileName("");
      if (onCreated) onCreated();
    } catch (err) {
      setError(err.response?.data?.error || "Failed to list item");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="card stack" style={{ maxWidth: 780, margin: "0 auto" }}>
      <div>
        <h3 style={{ margin: "0 0 4px" }}>List a Physical Item</h3>
        <p className="muted" style={{ margin: 0 }}>
          Base cash deposit is computed automatically by category risk factor.
        </p>
      </div>

      {error && <div className="error-box">{error}</div>}
      {success && <div className="success-box">{success}</div>}

      <form onSubmit={handleSubmit} className="stack">
        <div>
          <label>Item Name</label>
          <input
            name="name"
            value={form.name}
            onChange={handleChange}
            placeholder="e.g. Casio fx-991EX Scientific Calculator"
            required
          />
        </div>

        <div className="row">
          <div style={{ flex: 1 }}>
            <label>Category</label>
            <select name="category" value={form.category} onChange={handleChange}>
              <option value="book">Book (20% deposit)</option>
              <option value="calculator">Calculator (30% deposit)</option>
              <option value="blazer">Blazer (25% deposit)</option>
              <option value="cycle">Cycle (15% deposit)</option>
            </select>
          </div>
          <div style={{ flex: 1 }}>
            <label>Estimated Value (₹)</label>
            <input
              type="number"
              min="0"
              name="estimatedValue"
              value={form.estimatedValue}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <div>
          <label>Description</label>
          <textarea
            name="description"
            rows={3}
            value={form.description}
            onChange={handleChange}
            placeholder="Condition, size, exam eligibility, etc."
            required
          />
        </div>

        <div className="row">
          <div style={{ flex: 1 }}>
            <label>Recommended Days</label>
            <input
              type="number"
              min="1"
              name="recommendedDays"
              value={form.recommendedDays}
              onChange={handleChange}
              required
            />
          </div>
          <div style={{ flex: 1 }}>
            <label>Available Count</label>
            <input
              type="number"
              min="1"
              name="availableCount"
              value={form.availableCount}
              onChange={handleChange}
              required
            />
          </div>
        </div>

        <div>
          <label>Upload Photo (PNG / JPG, optional)</label>
          <input
            type="file"
            accept=".png,.jpg,.jpeg,image/png,image/jpeg"
            onChange={handleFileChange}
          />
          {fileName && (
            <div className="between" style={{ marginTop: 6 }}>
              <span className="muted">Selected: {fileName}</span>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ padding: "4px 8px", fontSize: "0.8rem" }}
                onClick={() => {
                  setFileName("");
                  setForm((prev) => ({ ...prev, photoUrl: "" }));
                }}
              >
                Remove
              </button>
            </div>
          )}
          {form.photoUrl && (
            <img
              src={form.photoUrl}
              alt="Preview"
              style={{
                marginTop: 8,
                width: "100%",
                maxHeight: 160,
                objectFit: "cover",
                borderRadius: 6,
                border: "1px solid #e2e8f0",
              }}
            />
          )}
        </div>

        <div>
          <label>Or Photo URL (optional)</label>
          <input
            name="photoUrl"
            value={form.photoUrl.startsWith("data:") ? "" : form.photoUrl}
            onChange={(e) => {
              setFileName("");
              handleChange(e);
            }}
            placeholder="https://..."
          />
        </div>

        <div className="between" style={{ paddingTop: 4 }}>
          <span className="muted">
            Computed Base Cash Deposit: <strong>₹{previewDeposit}</strong>
          </span>
          <button type="submit" className="btn" disabled={loading}>
            {loading ? "Listing..." : "Publish Item"}
          </button>
        </div>
      </form>
    </div>
  );
}
