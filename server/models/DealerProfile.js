const mongoose = require("mongoose");

const indianPhone = /^(?:\+91[-\s]?)?[6-9]\d{9}$/;
const indianPincode = /^\d{6}$/;
const gstNumber = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

const dealerProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    businessName: { type: String, required: [true, "Business name is required"], trim: true },
    businessType: { type: String, required: [true, "Business type is required"], enum: ["SEED", "FERTILIZER", "PESTICIDE", "EQUIPMENT", "PRODUCE", "MULTI_CATEGORY", "OTHER"] },
    phone: { type: String, trim: true, validate: { validator: (value) => !value || indianPhone.test(value), message: "Please provide a valid Indian phone number" } },
    email: { type: String, trim: true, lowercase: true, validate: { validator: (value) => !value || /^\S+@\S+\.\S+$/.test(value), message: "Please provide a valid email address" } },
    address: { type: String, trim: true },
    village: { type: String, trim: true },
    district: { type: String, trim: true },
    state: { type: String, trim: true },
    pincode: { type: String, trim: true, validate: { validator: (value) => !value || indianPincode.test(value), message: "Pincode must be a six-digit Indian pincode" } },
    gstNumber: { type: String, trim: true, uppercase: true, validate: { validator: (value) => !value || gstNumber.test(value), message: "Please provide a valid GST number" } },
    licenseNumber: { type: String, trim: true },
    isVerified: { type: Boolean, default: false },
    verificationStatus: { type: String, enum: ["PENDING", "VERIFIED", "REJECTED"], default: "PENDING" },
  },
  { timestamps: true, collection: "dealer_profiles" }
);

module.exports = mongoose.model("DealerProfile", dealerProfileSchema);
