const mongoose = require("mongoose");
const FarmerProfile = require("../models/FarmerProfile");
const DealerProfile = require("../models/DealerProfile");

const farmerFields = ["farmName", "phone", "address", "village", "district", "state", "pincode", "experienceYears", "farmingType"];
const dealerFields = ["businessName", "businessType", "phone", "email", "address", "village", "district", "state", "pincode", "gstNumber", "licenseNumber"];
const pick = (source, fields) => Object.fromEntries(fields.filter((field) => Object.hasOwn(source, field)).map((field) => [field, source[field]]));

const ownProfile = (Model, fields) => ({
  get: async (req, res, next) => {
    try {
      const profile = await Model.findOne({ user: req.user._id });
      if (!profile) return res.status(404).json({ success: false, message: "Profile not found" });
      return res.status(200).json({ success: true, profile });
    } catch (error) { return next(error); }
  },
  upsert: async (req, res, next) => {
    try {
      const values = pick(req.body, fields);
      const profile = await Model.findOneAndUpdate(
        { user: req.user._id },
        { $set: values, $setOnInsert: { user: req.user._id } },
        { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
      );
      return res.status(200).json({ success: true, profile });
    } catch (error) { return next(error); }
  },
});

const farmer = ownProfile(FarmerProfile, farmerFields);
const dealer = ownProfile(DealerProfile, dealerFields);
exports.getFarmerProfile = farmer.get;
exports.upsertFarmerProfile = farmer.upsert;
exports.getDealerProfile = dealer.get;
exports.upsertDealerProfile = dealer.upsert;

exports.verifyProfile = (Model) => async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.profileId)) {
      return res.status(400).json({ success: false, message: "Invalid profile ID" });
    }
    const { verificationStatus } = req.body;
    if (!["PENDING", "VERIFIED", "REJECTED"].includes(verificationStatus)) {
      return res.status(400).json({ success: false, message: "verificationStatus must be PENDING, VERIFIED, or REJECTED" });
    }
    const profile = await Model.findByIdAndUpdate(
      req.params.profileId,
      { verificationStatus, isVerified: verificationStatus === "VERIFIED" },
      { new: true, runValidators: true }
    );
    if (!profile) return res.status(404).json({ success: false, message: "Profile not found" });
    return res.status(200).json({ success: true, profile });
  } catch (error) { return next(error); }
};
