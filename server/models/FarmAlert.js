const mongoose = require("mongoose");

const farmAlertSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", index: true },
    farm: { type: mongoose.Schema.Types.ObjectId, ref: "Farm", index: true },
    category: { type: String, enum: ["WEATHER", "PEST_RISK", "MARKET", "SUBSIDY"], default: "WEATHER" },
    severity: { type: String, enum: ["INFO", "WARNING", "CRITICAL"], default: "INFO" },
    title: { type: String, required: true, trim: true },
    message: { type: String, required: true, trim: true },
    advisory: { type: String, trim: true },
    isRead: { type: Boolean, default: false },
  },
  { timestamps: true, collection: "farm_alerts" }
);

module.exports = mongoose.model("FarmAlert", farmAlertSchema);
