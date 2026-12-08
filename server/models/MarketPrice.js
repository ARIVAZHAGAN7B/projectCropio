const mongoose = require("mongoose");

const marketPriceSchema = new mongoose.Schema(
  {
    commodity: { type: String, required: true, trim: true, index: true },
    variety: { type: String, trim: true, default: "FAQ" },
    market: { type: String, required: true, trim: true },
    district: { type: String, trim: true, index: true },
    state: { type: String, trim: true, index: true },
    minPrice: { type: Number, required: true, min: 0 },
    maxPrice: { type: Number, required: true, min: 0 },
    modalPrice: { type: Number, required: true, min: 0 },
    unit: { type: String, default: "INR/quintal" },
    arrivalsTonnes: { type: Number, min: 0, default: 0 },
    source: { type: String, required: true, trim: true },
    observedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true, collection: "market_prices" }
);

marketPriceSchema.index({ commodity: 1, state: 1, observedAt: -1 });

module.exports = mongoose.model("MarketPrice", marketPriceSchema);
