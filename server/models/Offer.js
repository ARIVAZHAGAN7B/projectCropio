const mongoose = require("mongoose");

const negotiationTurnSchema = new mongoose.Schema(
  {
    actor: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    actorRole: { type: String, enum: ["FARMER", "DEALER"], required: true },
    action: { type: String, enum: ["BID", "COUNTER", "ACCEPT", "REJECT", "WITHDRAW"], required: true },
    quantity: { type: Number, required: true, min: 0.01 },
    pricePerUnit: { type: Number, required: true, min: 1 },
    message: { type: String, trim: true },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const offerSchema = new mongoose.Schema(
  {
    offerType: { type: String, enum: ["PRODUCE_BID", "REQUIREMENT_OFFER"], default: "PRODUCE_BID" },
    listing: { type: mongoose.Schema.Types.ObjectId, ref: "ProduceListing", index: true },
    requirement: { type: mongoose.Schema.Types.ObjectId, ref: "PurchaseRequirement", index: true },
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    cropName: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: [0.01, "Quantity must be positive"] },
    unit: { type: String, enum: ["KG", "QUINTAL", "TON"], default: "QUINTAL" },
    offeredPricePerUnit: { type: Number, required: true, min: [1, "Offered price must be positive"] },
    totalAmount: { type: Number, required: true, min: 1 },
    message: { type: String, trim: true },
    status: {
      type: String,
      enum: ["PENDING", "COUNTERED", "ACCEPTED", "REJECTED", "EXPIRED", "WITHDRAWN"],
      default: "PENDING",
      index: true,
    },
    lastActionBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    expiresAt: { type: Date, default: () => new Date(Date.now() + 48 * 3600_000) },
    history: { type: [negotiationTurnSchema], default: [] },
  },
  { timestamps: true, collection: "offers" }
);

module.exports = mongoose.model("Offer", offerSchema);
