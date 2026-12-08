import { useState } from "react";
import { Navigate, Route, Routes, useNavigate } from "react-router-dom";
import { login, register } from "./services/auth";
import { disconnectSocket } from "./services/socket";
import "./App.css";
import AppShell from "./components/AppShell";
import ProfilePage from "./pages/ProfilePage";
import FarmDashboard from "./pages/FarmDashboard";
import MarketplacePage from "./pages/MarketplacePage";
import IntelligencePage from "./pages/IntelligencePage";
import AiLabPage from "./pages/AiLabPage";

const homeFor = (user) =>
  user?.role === "FARMER"
    ? "/farms"
    : user?.role === "DEALER"
      ? "/marketplace"
      : user?.role === "ADMIN"
        ? "/dashboard"
        : "/";

const readUser = () => {
  try {
    return JSON.parse(localStorage.getItem("cropio_user")) || null;
  } catch {
    return null;
  }
};

function ProtectedRoute({ user, roles, children }) {
  if (!user) return <Navigate to="/" replace />;
  if (roles && !roles.includes(user.role)) return <Navigate to={homeFor(user)} replace />;
  return children;
}

function AuthPage({ user, onAuthenticated }) {
  const navigate = useNavigate();
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({ name: "", email: "", password: "", role: "FARMER" });
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (user) return <Navigate to={homeFor(user)} replace />;

  const submit = async (event) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);
    try {
      const result =
        mode === "login"
          ? await login({ email: form.email, password: form.password })
          : await register(form);
      localStorage.setItem("cropio_token", result.token);
      localStorage.setItem("cropio_user", JSON.stringify(result.user));
      onAuthenticated(result.user);
      navigate(homeFor(result.user), { replace: true });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const update = (event) => setForm((current) => ({ ...current, [event.target.name]: event.target.value }));

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <p className="eyebrow">CROPIO · AI FARM-TO-MARKET</p>
        <h1 id="auth-title">{mode === "login" ? "Welcome back" : "Create your account"}</h1>
        <p className="subtitle">
          {mode === "login"
            ? "Sign in to access live crop prices, produce bidding, mandi intelligence, and AI crop diagnostics."
            : "Join Cropio as a Farmer or Dealer to trade produce and access AI intelligence."}
        </p>
        <div className="tabs" role="tablist" aria-label="Authentication options">
          <button
            type="button"
            className={mode === "login" ? "tab active" : "tab"}
            onClick={() => { setMode("login"); setError(""); }}
          >
            Sign in
          </button>
          <button
            type="button"
            className={mode === "register" ? "tab active" : "tab"}
            onClick={() => { setMode("register"); setError(""); }}
          >
            Register
          </button>
        </div>
        <form onSubmit={submit}>
          {mode === "register" && (
            <>
              <label htmlFor="name">Full name</label>
              <input id="name" name="name" value={form.name} onChange={update} minLength="2" required autoComplete="name" />
            </>
          )}
          <label htmlFor="email">Email address</label>
          <input id="email" name="email" type="email" value={form.email} onChange={update} required autoComplete="email" />
          <label htmlFor="password">Password</label>
          <input
            id="password"
            name="password"
            type="password"
            value={form.password}
            onChange={update}
            minLength="8"
            required
            autoComplete={mode === "login" ? "current-password" : "new-password"}
          />
          {mode === "register" && (
            <>
              <label htmlFor="role">I am a</label>
              <select id="role" name="role" value={form.role} onChange={update}>
                <option value="FARMER">Farmer</option>
                <option value="DEALER">Dealer</option>
              </select>
            </>
          )}
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button" disabled={isSubmitting}>
            {isSubmitting ? "Please wait..." : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>
      </section>
    </main>
  );
}

function AdminHome() {
  return (
    <section className="ws-card">
      <h1>Administrator Workspace</h1>
      <p>Use the navigation bar to inspect the live Marketplace, Mandi/Weather Aggregation Engine, and AI Lab.</p>
    </section>
  );
}

export default function App() {
  const [user, setUser] = useState(readUser);

  const logout = () => {
    disconnectSocket();
    localStorage.removeItem("cropio_token");
    localStorage.removeItem("cropio_user");
    setUser(null);
  };

  return (
    <Routes>
      <Route path="/" element={<AuthPage user={user} onAuthenticated={setUser} />} />
      <Route
        path="/profile"
        element={
          <ProtectedRoute user={user} roles={["FARMER", "DEALER"]}>
            <AppShell user={user} onLogout={logout}>
              <ProfilePage role={user?.role} onLogout={logout} />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/farms/*"
        element={
          <ProtectedRoute user={user} roles={["FARMER"]}>
            <AppShell user={user} onLogout={logout}>
              <FarmDashboard onLogout={logout} />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/marketplace"
        element={
          <ProtectedRoute user={user} roles={["FARMER", "DEALER", "ADMIN"]}>
            <AppShell user={user} onLogout={logout}>
              <MarketplacePage user={user} />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/intelligence"
        element={
          <ProtectedRoute user={user} roles={["FARMER", "DEALER", "ADMIN"]}>
            <AppShell user={user} onLogout={logout}>
              <IntelligencePage />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/ai"
        element={
          <ProtectedRoute user={user} roles={["FARMER", "DEALER", "ADMIN"]}>
            <AppShell user={user} onLogout={logout}>
              <AiLabPage />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route
        path="/dashboard"
        element={
          <ProtectedRoute user={user} roles={["ADMIN"]}>
            <AppShell user={user} onLogout={logout}>
              <AdminHome />
            </AppShell>
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to={homeFor(user)} replace />} />
    </Routes>
  );
}
