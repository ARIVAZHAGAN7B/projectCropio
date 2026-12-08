const { Server } = require("socket.io");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

function extractToken(socket) {
  const authToken = socket.handshake.auth?.token;
  if (authToken) return authToken.replace(/^Bearer\s+/i, "");

  const header = socket.handshake.headers?.authorization;
  if (header && header.startsWith("Bearer ")) {
    return header.slice(7);
  }
  return null;
}

function attachSocketServer(httpServer, options = {}) {
  const io = new Server(httpServer, {
    cors: {
      origin: options.corsOrigin || process.env.CLIENT_ORIGIN || "http://localhost:5173",
      methods: ["GET", "POST"],
      credentials: true,
    },
  });

  // Authenticate every Socket.IO handshake using the shared JWT secret
  io.use(async (socket, next) => {
    try {
      const token = extractToken(socket);
      if (!token) {
        return next(new Error("Authentication token required"));
      }
      if (!process.env.JWT_SECRET) {
        return next(new Error("JWT_SECRET is not configured"));
      }

      const payload = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(payload.userId).select("_id name email role isActive");
      if (!user || !user.isActive) {
        return next(new Error("Invalid or inactive user"));
      }

      socket.user = {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        role: user.role,
      };
      return next();
    } catch {
      return next(new Error("Authentication failed"));
    }
  });

  io.on("connection", (socket) => {
    const { id, role, name } = socket.user;
    socket.join(`user:${id}`);
    socket.join(`role:${role}`);
    socket.join("market:prices");
    socket.join("marketplace:live");

    socket.emit("socket:ready", {
      userId: id,
      name,
      role,
      channels: [`user:${id}`, `role:${role}`, "market:prices", "marketplace:live"],
      connectedAt: new Date().toISOString(),
    });

    socket.on("listing:subscribe", (listingId) => {
      if (typeof listingId === "string" && listingId.trim()) {
        socket.join(`listing:${listingId.trim()}`);
      }
    });

    socket.on("listing:unsubscribe", (listingId) => {
      if (typeof listingId === "string" && listingId.trim()) {
        socket.leave(`listing:${listingId.trim()}`);
      }
    });

    socket.on("market:subscribe", () => {
      socket.join("market:prices");
    });
  });

  return io;
}

module.exports = {
  attachSocketServer,
};
