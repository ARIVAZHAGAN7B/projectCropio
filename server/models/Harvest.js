const mongoose = require("mongoose");

const harvestSchema = new mongoose.Schema(
  {
    farmer: { type: mongoose.Schema.Types.ObjectId, ref: "FarmerProfile", required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    cropSeason: { type: mongoose.Schema.Types.ObjectId, ref: "CropSeason" },
    cropName: { type: String, required: true, trim: true },
    variety: { type: String, trim: true },
    quantity: { type: Number, required: true, min: [0.01, "Harvest quantity must be positive"] },
    unit: { type: String, enum: ["KG", "QUINTAL", "TON"], default: "QUINTAL" },
    grade: { type: String, enum: ["GRADE_A", "GRADE_B", "GRADE_C"], default: "GRADE_A" },
    expectedPricePerUnit: { type: Number, required: true, min: [1, "Expected price must be positive"] },
    harvestDate: { type: Date, default: Date.now },
    notes: { type: String, trim: true },
  },
  { timestamps: true, collection: "harvests" }
);

module.exports = mongoose.model("Harvest", harvestSchema);
