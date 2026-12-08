const mongoose = require("mongoose");

const governmentSchemeSchema = new mongoose.Schema(
  {
    schemeCode: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    ministry: { type: String, trim: true },
    category: { type: String, enum: ["INCOME_SUPPORT", "INSURANCE", "IRRIGATION", "SOLAR", "CREDIT", "MARKET_LINKAGE", "SOIL_HEALTH"], required: true },
    benefitSummary: { type: String, required: true, trim: true },
    maxBenefitInr: { type: Number, min: 0 },
    eligibleFarmingTypes: [{ type: String, enum: ["SMALL", "MEDIUM", "LARGE"] }],
    applicableStates: [{ type: String }],
    requiresVerifiedProfile: { type: Boolean, default: false },
    applicationUrl: { type: String, trim: true },
    source: { type: String, default: "MyScheme / Ministry of Agriculture" },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, collection: "government_schemes" }
);

module.exports = mongoose.model("GovernmentScheme", governmentSchemeSchema);
