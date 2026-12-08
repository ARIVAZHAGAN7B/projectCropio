import { useEffect, useState } from "react";
import { NavLink } from "react-router-dom";
import { connectSocket, getSocket } from "../services/socket";
import "./AppShell.css";

export default function AppShell({ user, onLogout, children }) {
  const [socketConnected, setSocketConnected] = useState(() => Boolean(getSocket()?.connected));

  useEffect(() => {
    const socket = connectSocket();
    if (!socket) return undefined;

    const onConnect = () => setSocketConnected(true);
    const onDisconnect = () => setSocketConnected(false);

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
    };
  }, [user?.id]);

  return (
    <div className="cropio-shell">
      <header className="cropio-topbar">
        <div className="cropio-brand">
          <span className="cropio-logo">CROPIO</span>
          <span className="role-pill">{user?.role}</span>
          <span className={`live-pill ${socketConnected ? "live" : "offline"}`} title="Authenticated Socket.IO Channel">
            {socketConnected ? "● Live Socket.IO" : "○ Reconnecting"}
          </span>
        </div>

        <nav className="cropio-nav" aria-label="Primary navigation">
          {user?.role === "FARMER" && <NavLink to="/farms">Farms & Crops</NavLink>}
          {user?.role === "ADMIN" && <NavLink to="/dashboard">Admin</NavLink>}
          <NavLink to="/marketplace">Marketplace</NavLink>
          <NavLink to="/intelligence">Mandi & Weather</NavLink>
          <NavLink to="/ai">AI Lab</NavLink>
          {user?.role !== "ADMIN" && <NavLink to="/profile">Profile</NavLink>}
          <button type="button" className="logout-btn" onClick={onLogout}>
            Sign out
          </button>
        </nav>
      </header>
      <main className="cropio-main">{children}</main>
    </div>
  );
}
