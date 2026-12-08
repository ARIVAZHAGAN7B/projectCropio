const mongoose = require("mongoose");

const produceListingSchema = new mongoose.Schema(
  {
    farmer: { type: mongoose.Schema.Types.ObjectId, ref: "FarmerProfile", required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    harvest: { type: mongoose.Schema.Types.ObjectId, ref: "Harvest" },
    cropName: { type: String, required: true, trim: true, index: true },
    variety: { type: String, trim: true },
    grade: { type: String, enum: ["GRADE_A", "GRADE_B", "GRADE_C"], default: "GRADE_A", index: true },
    originalQuantity: { type: Number, required: true, min: [0.01, "Quantity must be positive"] },
    availableQuantity: { type: Number, required: true, min: 0 },
    reservedQuantity: { type: Number, default: 0, min: 0 },
    unit: { type: String, enum: ["KG", "QUINTAL", "TON"], default: "QUINTAL" },
    pricePerUnit: { type: Number, required: true, min: [1, "Price per unit must be positive"] },
    district: { type: String, trim: true, index: true },
    state: { type: String, trim: true, index: true },
    location: {
      type: { type: String, enum: ["Point"], default: "Point" },
      coordinates: { type: [Number], default: [76.9558, 11.0168] },
    },
    availableUntil: { type: Date },
    status: { type: String, enum: ["OPEN", "PARTIAL", "SOLD_OUT", "CLOSED"], default: "OPEN", index: true },
  },
  { timestamps: true, collection: "produce_listings" }
);

produceListingSchema.index({ location: "2dsphere" });

module.exports = mongoose.model("ProduceListing", produceListingSchema);
