const mongoose = require("mongoose");

const varietySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  description: { type: String, trim: true },
  typicalDurationDays: { type: Number, min: 1 },
}, { _id: false });

const cropSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true, trim: true },
  scientificName: { type: String, trim: true },
  category: { type: String, required: true, enum: ["CEREAL", "PULSE", "OILSEED", "VEGETABLE", "FRUIT", "SPICE", "FIBER", "CASH_CROP", "OTHER"] },
  description: { type: String, trim: true },
  varieties: { type: [varietySchema], default: [] },
  typicalDurationDays: { type: Number, min: 1 },
  suitableSoilTypes: [{ type: String, enum: ["ALLUVIAL", "BLACK", "RED", "LATERITE", "SANDY", "CLAY", "LOAMY", "SILTY", "OTHER"] }],
  waterRequirement: { type: String, enum: ["LOW", "MEDIUM", "HIGH"] },
  temperatureMin: Number,
  temperatureMax: Number,
  isActive: { type: Boolean, default: true },
}, { timestamps: true, collection: "crops" });

module.exports = mongoose.model("Crop", cropSchema);
