const mongoose = require("mongoose");

const pincode = /^\d{6}$/;
const pointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["Point"], required: true },
    coordinates: {
      type: [Number], required: true,
      validate: {
        validator: (value) => Array.isArray(value) && value.length === 2
          && value[0] >= -180 && value[0] <= 180 && value[1] >= -90 && value[1] <= 90,
        message: "Location must contain valid [longitude, latitude] coordinates",
      },
    },
  },
  { _id: false }
);

const farmSchema = new mongoose.Schema(
  {
    farmer: { type: mongoose.Schema.Types.ObjectId, ref: "FarmerProfile", required: true, index: true },
    name: { type: String, required: [true, "Farm name is required"], trim: true },
    description: { type: String, trim: true },
    totalArea: { type: Number, required: true, min: [Number.EPSILON, "Total area must be greater than zero"] },
    areaUnit: { type: String, required: true, enum: ["ACRE", "HECTARE"] },
    address: { type: String, trim: true },
    village: { type: String, trim: true },
    district: { type: String, trim: true },
    state: { type: String, trim: true },
    pincode: { type: String, trim: true, validate: { validator: (value) => !value || pincode.test(value), message: "Pincode must be a six-digit Indian pincode" } },
    location: pointSchema,
    status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE" },
  },
  { timestamps: true, collection: "farms" }
);

farmSchema.index({ location: "2dsphere" });
module.exports = mongoose.model("Farm", farmSchema);
