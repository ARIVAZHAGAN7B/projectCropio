const mongoose = require("mongoose");
const Crop = require("../models/Crop");

exports.listCrops = async (req, res, next) => {
  try { return res.json({ success: true, data: await Crop.find({ isActive: true }).sort({ name: 1 }) }); } catch (error) { return next(error); }
};
exports.getCrop = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.cropId)) return res.status(400).json({ success: false, message: "Invalid crop ID" });
    const crop = await Crop.findOne({ _id: req.params.cropId, isActive: true });
    if (!crop) return res.status(404).json({ success: false, message: "Crop not found" });
    return res.json({ success: true, data: crop });
  } catch (error) { return next(error); }
};
