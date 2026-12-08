const mongoose = require("mongoose");

const ORDER_STATES = [
  "PENDING",
  "CONFIRMED",
  "PROCESSING",
  "READY_FOR_PICKUP",
  "DISPATCHED",
  "DELIVERED",
  "COMPLETED",
  "CANCELLED",
];

const VALID_TRANSITIONS = {
  PENDING: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["PROCESSING", "CANCELLED"],
  PROCESSING: ["READY_FOR_PICKUP", "CANCELLED"],
  READY_FOR_PICKUP: ["DISPATCHED"],
  DISPATCHED: ["DELIVERED"],
  DELIVERED: ["COMPLETED"],
  COMPLETED: [],
  CANCELLED: [],
};

const orderSchema = new mongoose.Schema(
  {
    orderNumber: { type: String, required: true, unique: true },
    orderKind: { type: String, enum: ["PRODUCE", "PRODUCT"], default: "PRODUCE" },
    offer: { type: mongoose.Schema.Types.ObjectId, ref: "Offer" },
    listing: { type: mongoose.Schema.Types.ObjectId, ref: "ProduceListing" },
    product: { type: mongoose.Schema.Types.ObjectId, ref: "DealerProduct" },
    buyer: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    seller: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    itemName: { type: String, required: true, trim: true },
    quantity: { type: Number, required: true, min: 0.01 },
    unit: { type: String, default: "QUINTAL" },
    unitPrice: { type: Number, required: true, min: 1 },
    totalAmount: { type: Number, required: true, min: 1 },
    status: { type: String, enum: ORDER_STATES, default: "PENDING", index: true },
    paymentStatus: { type: String, enum: ["UNPAID", "PENDING_VERIFICATION", "VERIFIED", "FAILED"], default: "UNPAID" },
    paymentReference: { type: String, trim: true },
    statusHistory: [
      {
        status: { type: String, enum: ORDER_STATES },
        actor: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        note: { type: String },
        at: { type: Date, default: Date.now },
      },
    ],
  },
  { timestamps: true, collection: "orders" }
);

orderSchema.statics.ORDER_STATES = ORDER_STATES;
orderSchema.statics.VALID_TRANSITIONS = VALID_TRANSITIONS;

orderSchema.methods.canTransitionTo = function canTransitionTo(nextStatus) {
  const allowed = VALID_TRANSITIONS[this.status] || [];
  return allowed.includes(nextStatus);
};

module.exports = mongoose.model("Order", orderSchema);
