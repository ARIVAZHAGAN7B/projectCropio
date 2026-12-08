const express = require("express");
const cors = require("cors");
const authRoutes = require("./routes/authRoutes");
const farmerRoutes = require("./routes/farmerRoutes");
const dealerRoutes = require("./routes/dealerRoutes");
const adminRoutes = require("./routes/adminRoutes");
const farmRoutes = require("./routes/farmRoutes");
const cropRoutes = require("./routes/cropRoutes");
const intelligenceRoutes = require("./routes/intelligenceRoutes");
const marketplaceRoutes = require("./routes/marketplaceRoutes");
const aiRoutes = require("./routes/aiRoutes");
const { getRedisStatus } = require("./config/redis");

const app = express();

app.use(
  cors({
    origin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
    credentials: true,
  })
);

app.use(express.json());

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/farmer", farmerRoutes);
app.use("/api/v1/dealer", dealerRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/farms", farmRoutes);
app.use("/api/v1/crops", cropRoutes);
app.use("/api/v1", intelligenceRoutes);
app.use("/api/v1", marketplaceRoutes);
app.use("/api/v1/ai", aiRoutes);

app.get("/api/v1/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Cropio API is running",
    redis: getRedisStatus(),
    socketReady: Boolean(app.get("io")),
  });
});

app.use((error, req, res, next) => {
  if (error.name === "ValidationError" || error.name === "CastError") {
    return res.status(400).json({
      success: false,
      message: error.name === "CastError"
        ? `Invalid value for ${error.path}`
        : Object.values(error.errors).map((item) => item.message).join(", "),
    });
  }

  if (error.name === "MulterError" || /Only image files are allowed/i.test(error.message || "")) {
    return res.status(400).json({ success: false, message: error.message });
  }

  if (error.code === 11000) {
    const message = error.keyPattern?.plot && error.keyPattern?.status
      ? "This plot already has a planned or active crop season"
      : "Email is already in use";
    return res.status(409).json({ success: false, message });
  }

  console.error(error);
  return res.status(500).json({ success: false, message: "Internal server error" });
});

module.exports = app;
