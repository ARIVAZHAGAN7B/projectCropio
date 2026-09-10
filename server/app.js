const express = require("express");
const cors = require("cors");
const authRoutes = require("./routes/authRoutes");

const app = express();

app.use(
  cors({
    origin: "http://localhost:5173",
  })
);

app.use(express.json());

app.use("/api/v1/auth", authRoutes);

app.get("/api/v1/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Corpio API is running",
  });
});

app.use((error, req, res, next) => {
  if (error.name === "ValidationError") {
    return res.status(400).json({
      success: false,
      message: Object.values(error.errors).map((item) => item.message).join(", "),
    });
  }

  if (error.code === 11000) {
    return res.status(409).json({ success: false, message: "Email is already in use" });
  }

  console.error(error);
  return res.status(500).json({ success: false, message: "Internal server error" });
});

module.exports = app;
