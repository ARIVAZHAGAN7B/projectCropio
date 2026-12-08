const mongoose = require("mongoose");

const purchaseRequirementSchema = new mongoose.Schema(
  {
    dealer: { type: mongoose.Schema.Types.ObjectId, ref: "DealerProfile", required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    cropName: { type: String, required: true, trim: true, index: true },
    preferredGrade: { type: String, enum: ["GRADE_A", "GRADE_B", "GRADE_C"], default: "GRADE_A" },
    requiredQuantity: { type: Number, required: true, min: [0.01, "Required quantity must be positive"] },
    fulfilledQuantity: { type: Number, default: 0, min: 0 },
    unit: { type: String, enum: ["KG", "QUINTAL", "TON"], default: "QUINTAL" },
    maxPricePerUnit: { type: Number, required: true, min: [1, "Max price must be positive"] },
    district: { type: String, trim: true },
    state: { type: String, trim: true },
    neededBy: { type: Date },
    status: { type: String, enum: ["OPEN", "MATCHED", "FULFILLED", "CLOSED"], default: "OPEN", index: true },
  },
  { timestamps: true, collection: "purchase_requirements" }
);

module.exports = mongoose.model("PurchaseRequirement", purchaseRequirementSchema);
