import { useState } from "react";
import api from "../api";

export default function AuthPage({ onAuthSuccess }) {
  const [mode, setMode] = useState("login");
  const [showPassword, setShowPassword] = useState(false);
  const [form, setForm] = useState({
    collegeId: "",
    name: "",
    hostelBlock: "",
    roomNumber: "",
    password: "",
  });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const endpoint = mode === "login" ? "/auth/login" : "/auth/register";
      const payload =
        mode === "login"
          ? { collegeId: form.collegeId, password: form.password }
          : form;
      const { data } = await api.post(endpoint, payload);
      localStorage.setItem("hostelpool_token", data.token);
      onAuthSuccess(data.user);
    } catch (err) {
      setError(err.response?.data?.error || "Authentication failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container" style={{ maxWidth: 440, marginTop: 48 }}>
      <div className="card stack">
        <div>
          <h2 style={{ margin: "0 0 4px" }}>HostelPool</h2>
          <p className="muted" style={{ margin: 0 }}>
            Campus peer-to-peer resource sharing with cash deposit custody
          </p>
        </div>

        <div className="row">
          <button
            type="button"
            className={`btn ${mode === "login" ? "" : "btn-secondary"}`}
            onClick={() => {
              setMode("login");
              setError("");
            }}
          >
            Login
          </button>
          <button
            type="button"
            className={`btn ${mode === "register" ? "" : "btn-secondary"}`}
            onClick={() => {
              setMode("register");
              setError("");
            }}
          >
            Register
          </button>
        </div>

        {error && <div className="error-box">{error}</div>}

        <form onSubmit={handleSubmit} className="stack">
          <div>
            <label>College ID</label>
            <input
              name="collegeId"
              value={form.collegeId}
              onChange={handleChange}
              placeholder="e.g. 2023CS101"
              required
            />
          </div>

          {mode === "register" && (
            <>
              <div>
                <label>Full Name</label>
                <input
                  name="name"
                  value={form.name}
                  onChange={handleChange}
                  placeholder="e.g. Aarav Sharma"
                  required
                />
              </div>
              <div className="row">
                <div style={{ flex: 1 }}>
                  <label>Hostel Block</label>
                  <input
                    name="hostelBlock"
                    value={form.hostelBlock}
                    onChange={handleChange}
                    placeholder="e.g. Block A"
                    required
                  />
                </div>
                <div style={{ flex: 1 }}>
                  <label>Room Number</label>
                  <input
                    name="roomNumber"
                    value={form.roomNumber}
                    onChange={handleChange}
                    placeholder="e.g. 204"
                    required
                  />
                </div>
              </div>
            </>
          )}

          <div>
            <label>Password</label>
            <div className="password-wrap">
              <input
                type={showPassword ? "text" : "password"}
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="••••••••"
                required
              />
              <button
                type="button"
                className="eye-btn"
                aria-label={showPassword ? "Hide password" : "Show password"}
                onClick={() => setShowPassword((prev) => !prev)}
                title={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
                    <line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </div>

          <button type="submit" className="btn" disabled={loading}>
            {loading
              ? "Please wait..."
              : mode === "login"
                ? "Sign In"
                : "Create Account"}
          </button>
        </form>
      </div>
    </div>
  );
}
