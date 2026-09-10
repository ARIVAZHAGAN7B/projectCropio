const express = require("express");
const cors = require("cors");
const authRoutes = require("./routes/authRoutes");
const farmerRoutes = require("./routes/farmerRoutes");
const dealerRoutes = require("./routes/dealerRoutes");
const adminRoutes = require("./routes/adminRoutes");
const farmRoutes = require("./routes/farmRoutes");

const app = express();

app.use(
  cors({
    origin: "http://localhost:5173",
  })
);

app.use(express.json());

app.use("/api/v1/auth", authRoutes);
app.use("/api/v1/farmer", farmerRoutes);
app.use("/api/v1/dealer", dealerRoutes);
app.use("/api/v1/admin", adminRoutes);
app.use("/api/v1/farms", farmRoutes);

app.get("/api/v1/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Corpio API is running",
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

  if (error.code === 11000) {
    return res.status(409).json({ success: false, message: "Email is already in use" });
  }

  console.error(error);
  return res.status(500).json({ success: false, message: "Internal server error" });
});

module.exports = app;
