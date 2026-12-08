const mongoose = require("mongoose");

const dealerProductSchema = new mongoose.Schema(
  {
    dealer: { type: mongoose.Schema.Types.ObjectId, ref: "DealerProfile", required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    name: { type: String, required: true, trim: true },
    category: { type: String, enum: ["SEED", "FERTILIZER", "PESTICIDE", "EQUIPMENT", "OTHER"], required: true, index: true },
    sku: { type: String, trim: true },
    description: { type: String, trim: true },
    unit: { type: String, default: "BAG" },
    pricePerUnit: { type: Number, required: true, min: [1, "Price must be positive"] },
    totalStock: { type: Number, required: true, min: 0 },
    reservedStock: { type: Number, default: 0, min: 0 },
    availableStock: { type: Number, required: true, min: 0 },
    district: { type: String, trim: true },
    state: { type: String, trim: true },
    status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE", index: true },
  },
  { timestamps: true, collection: "products" }
);

module.exports = mongoose.model("DealerProduct", dealerProductSchema);
