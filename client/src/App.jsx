import { useEffect, useState } from "react";
import api from "./api";
import AuthPage from "./components/AuthPage";
import MarketplacePage from "./components/MarketplacePage";
import AddItemForm from "./components/AddItemForm";
import ActivityPage from "./components/ActivityPage";

export default function App() {
  const [user, setUser] = useState(null);
  const [checkingAuth, setCheckingAuth] = useState(true);
  const [tab, setTab] = useState("marketplace");

  const refreshUser = async () => {
    const token = localStorage.getItem("hostelpool_token");
    if (!token) {
      setUser(null);
      setCheckingAuth(false);
      return;
    }
    try {
      const { data } = await api.get("/auth/me");
      setUser(data.user);
    } catch {
      localStorage.removeItem("hostelpool_token");
      setUser(null);
    } finally {
      setCheckingAuth(false);
    }
  };

  useEffect(() => {
    refreshUser();
  }, []);

  const handleLogout = () => {
    localStorage.removeItem("hostelpool_token");
    setUser(null);
    setTab("marketplace");
  };

  if (checkingAuth) {
    return (
      <div className="container muted" style={{ marginTop: 40 }}>
        Loading HostelPool...
      </div>
    );
  }

  if (!user) {
    return <AuthPage onAuthSuccess={(u) => setUser(u)} />;
  }

  return (
    <div>
      <nav className="navbar">
        <div className="row" style={{ gap: 18 }}>
          <span className="brand">hostelPool</span>
          <div className="nav-links">
            <button
              type="button"
              className={`nav-btn ${tab === "marketplace" ? "active" : ""}`}
              onClick={() => setTab("marketplace")}
            >
              Explore
            </button>
            <button
              type="button"
              className={`nav-btn ${tab === "activity" ? "active" : ""}`}
              onClick={() => setTab("activity")}
            >
              My Items
            </button>
            <button
              type="button"
              className={`nav-btn ${tab === "add" ? "active" : ""}`}
              onClick={() => setTab("add")}
            >
              + List Resource
            </button>
          </div>
        </div>

        <div className="user-pill">
          <span>
            {user.name} ({user.collegeId})
          </span>
          <span className="badge badge-blue">
            Trust: {user.trustScore} ({user.trustTier?.status})
          </span>
          <span className="badge">
            Borrows: {user.activeBorrowCount}/{user.trustTier?.maxItems ?? 0}
          </span>
          <button type="button" className="nav-btn" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </nav>

      <main className="container">
        {tab === "marketplace" && (
          <MarketplacePage
            user={user}
            onBorrowSuccess={refreshUser}
            onGoToList={() => setTab("add")}
          />
        )}
        {tab === "add" && (
          <AddItemForm
            onCreated={() => {
              setTab("marketplace");
            }}
          />
        )}
        {tab === "activity" && <ActivityPage onUserUpdate={refreshUser} />}
      </main>
    </div>
  );
}
