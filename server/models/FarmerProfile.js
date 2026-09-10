const mongoose = require("mongoose");

const indianPhone = /^(?:\+91[-\s]?)?[6-9]\d{9}$/;
const indianPincode = /^\d{6}$/;

const farmerProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
    farmName: { type: String, trim: true },
    phone: { type: String, trim: true, validate: { validator: (value) => !value || indianPhone.test(value), message: "Please provide a valid Indian phone number" } },
    address: { type: String, trim: true },
    village: { type: String, trim: true },
    district: { type: String, trim: true },
    state: { type: String, trim: true },
    pincode: { type: String, trim: true, validate: { validator: (value) => !value || indianPincode.test(value), message: "Pincode must be a six-digit Indian pincode" } },
    experienceYears: { type: Number, min: [0, "Experience years cannot be negative"] },
    farmingType: { type: String, enum: ["SMALL", "MEDIUM", "LARGE"] },
    isVerified: { type: Boolean, default: false },
    // Kept with isVerified so an administrator's pending/rejected decision is durable.
    verificationStatus: { type: String, enum: ["PENDING", "VERIFIED", "REJECTED"], default: "PENDING" },
  },
  { timestamps: true, collection: "farmer_profiles" }
);

module.exports = mongoose.model("FarmerProfile", farmerProfileSchema);
