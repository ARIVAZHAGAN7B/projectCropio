import { useEffect, useState } from "react";
import { login, register } from "./services/auth";
import "./App.css";
import FarmerProfile from "./pages/FarmerProfile";
import DealerProfile from "./pages/DealerProfile";
import FarmDashboard from "./pages/FarmDashboard";

function App() {
  const [pathname, setPathname] = useState(window.location.pathname);
  const [mode, setMode] = useState("login");
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "FARMER",
  });
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [user, setUser] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("cropio_user")) || null;
    } catch {
      return null;
    }
  });
  useEffect(() => {
    const onPopState = () => setPathname(window.location.pathname);
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const navigate = (path, replace = false) => {
    window.history[replace ? "replaceState" : "pushState"]({}, "", path);
    setPathname(path);
  };

  const updateForm = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
  };

  const switchMode = (nextMode) => {
    setMode(nextMode);
    setError("");
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setError("");
    setIsSubmitting(true);

    try {
      const result = mode === "login"
        ? await login({ email: form.email, password: form.password })
        : await register(form);

      localStorage.setItem("cropio_token", result.token);
      localStorage.setItem("cropio_user", JSON.stringify(result.user));
      setUser(result.user);
      navigate(result.user.role === "FARMER" ? "/farms" : "/profile", true);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("cropio_token");
    localStorage.removeItem("cropio_user");
    setUser(null);
    setForm({ name: "", email: "", password: "", role: "FARMER" });
    navigate("/", true);
  };

  if (user) {
    if (user.role === "FARMER") {
      return pathname === "/profile"
        ? <FarmerProfile onLogout={handleLogout} onFarms={() => navigate("/farms")} />
        : <FarmDashboard onProfile={() => navigate("/profile")} onLogout={handleLogout} />;
    }
    if (user.role === "DEALER") return <DealerProfile onLogout={handleLogout} />;
    return (
      <main className="auth-page">
        <section className="welcome-card">
          <p className="eyebrow">CROPIO</p>
          <h1>Welcome, {user.name}</h1>
          <p>You’re signed in as a {user.role.toLowerCase()}.</p>
          <button type="button" className="secondary-button" onClick={handleLogout}>
            Sign out
          </button>
        </section>
      </main>
    );
  }

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <p className="eyebrow">CROPIO</p>
        <h1 id="auth-title">{mode === "login" ? "Welcome back" : "Create your account"}</h1>
        <p className="subtitle">
          {mode === "login" ? "Sign in to continue to your workspace." : "Join Cropio to manage your agricultural business."}
        </p>

        <div className="tabs" role="tablist" aria-label="Authentication options">
          <button type="button" className={mode === "login" ? "tab active" : "tab"} onClick={() => switchMode("login")}>Sign in</button>
          <button type="button" className={mode === "register" ? "tab active" : "tab"} onClick={() => switchMode("register")}>Register</button>
        </div>

        <form onSubmit={handleSubmit}>
          {mode === "register" && (
            <>
              <label htmlFor="name">Full name</label>
              <input id="name" name="name" value={form.name} onChange={updateForm} minLength="2" required autoComplete="name" />
            </>
          )}

          <label htmlFor="email">Email address</label>
          <input id="email" name="email" type="email" value={form.email} onChange={updateForm} required autoComplete="email" />

          <label htmlFor="password">Password</label>
          <input id="password" name="password" type="password" value={form.password} onChange={updateForm} minLength="8" required autoComplete={mode === "login" ? "current-password" : "new-password"} />

          {mode === "register" && (
            <>
              <label htmlFor="role">I am a</label>
              <select id="role" name="role" value={form.role} onChange={updateForm}>
                <option value="FARMER">Farmer</option>
                <option value="DEALER">Dealer</option>
              </select>
            </>
          )}

          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="primary-button" disabled={isSubmitting}>
            {isSubmitting ? "Please wait…" : mode === "login" ? "Sign in" : "Create account"}
          </button>
        </form>
      </section>
    </main>
  );
}

export default App;
