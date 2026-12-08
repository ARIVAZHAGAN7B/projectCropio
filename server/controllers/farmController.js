const mongoose = require("mongoose");
const FarmerProfile = require("../models/FarmerProfile");
const Farm = require("../models/Farm");
const Plot = require("../models/Plot");

const farmFields = ["name", "description", "totalArea", "areaUnit", "address", "village", "district", "state", "pincode", "location"];
const plotFields = ["name", "plotNumber", "area", "areaUnit", "soilType", "soilPH", "nitrogen", "phosphorus", "potassium", "irrigationType", "waterSource", "location", "description"];
const pick = (body, fields) => Object.fromEntries(fields.filter((field) => Object.hasOwn(body, field)).map((field) => [field, body[field]]));
const invalidId = (id, res) => !mongoose.isValidObjectId(id) && res.status(400).json({ success: false, message: "Invalid resource ID" });

async function currentFarmer(userId) {
  // Farmers are sent to the farm dashboard immediately after registration.
  // Ensure their optional profile record exists before scoping farm queries to it.
  return FarmerProfile.findOneAndUpdate(
    { user: userId },
    { $setOnInsert: { user: userId } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
}
async function ownedFarm(farmer, farmId) {
  return Farm.findOne({ _id: farmId, farmer: farmer._id });
}

exports.createFarm = async (req, res, next) => {
  try {
    const farmer = await currentFarmer(req.user._id);
    if (!farmer) return res.status(404).json({ success: false, message: "Farmer profile not found" });
    const farm = await Farm.create({ ...pick(req.body, farmFields), farmer: farmer._id });
    return res.status(201).json({ success: true, data: farm });
  } catch (error) { return next(error); }
};
exports.listFarms = async (req, res, next) => {
  try {
    const farmer = await currentFarmer(req.user._id);
    if (!farmer) return res.status(404).json({ success: false, message: "Farmer profile not found" });
    const farms = await Farm.aggregate([{ $match: { farmer: farmer._id } }, { $lookup: { from: "plots", localField: "_id", foreignField: "farm", as: "plots" } }, { $addFields: { plotCount: { $size: "$plots" } } }, { $project: { plots: 0 } }, { $sort: { createdAt: -1 } }]);
    return res.status(200).json({ success: true, data: farms });
  } catch (error) { return next(error); }
};
exports.getFarm = async (req, res, next) => {
  try {
    if (invalidId(req.params.farmId, res)) return;
    const farmer = await currentFarmer(req.user._id);
    const farm = farmer && await ownedFarm(farmer, req.params.farmId);
    if (!farm) return res.status(404).json({ success: false, message: "Farm not found" });
    return res.status(200).json({ success: true, data: farm });
  } catch (error) { return next(error); }
};
exports.updateFarm = async (req, res, next) => {
  try {
    if (invalidId(req.params.farmId, res)) return;
    const farmer = await currentFarmer(req.user._id);
    const farm = farmer && await Farm.findOneAndUpdate({ _id: req.params.farmId, farmer: farmer._id }, { $set: pick(req.body, farmFields) }, { new: true, runValidators: true });
    if (!farm) return res.status(404).json({ success: false, message: "Farm not found" });
    return res.status(200).json({ success: true, data: farm });
  } catch (error) { return next(error); }
};
exports.setFarmStatus = async (req, res, next) => {
  try {
    if (invalidId(req.params.farmId, res)) return;
    if (!["ACTIVE", "INACTIVE"].includes(req.body.status)) return res.status(400).json({ success: false, message: "Status must be ACTIVE or INACTIVE" });
    const farmer = await currentFarmer(req.user._id);
    const farm = farmer && await Farm.findOneAndUpdate({ _id: req.params.farmId, farmer: farmer._id }, { status: req.body.status }, { new: true, runValidators: true });
    if (!farm) return res.status(404).json({ success: false, message: "Farm not found" });
    return res.status(200).json({ success: true, data: farm });
  } catch (error) { return next(error); }
};
exports.deleteFarm = async (req, res, next) => {
  try {
    if (invalidId(req.params.farmId, res)) return;
    const farmer = await currentFarmer(req.user._id);
    const farm = farmer && await ownedFarm(farmer, req.params.farmId);
    if (!farm) return res.status(404).json({ success: false, message: "Farm not found" });
    const plotCount = await Plot.countDocuments({ farm: farm._id });
    if (plotCount) return res.status(409).json({ success: false, message: "Farm has plots and must be deactivated instead" });
    await farm.deleteOne();
    return res.status(200).json({ success: true, message: "Farm deleted" });
  } catch (error) { return next(error); }
};

async function farmForRequest(req, res) {
  if (invalidId(req.params.farmId, res)) return null;
  const farmer = await currentFarmer(req.user._id);
  const farm = farmer && await ownedFarm(farmer, req.params.farmId);
  if (!farm) { res.status(404).json({ success: false, message: "Farm not found" }); return null; }
  return farm;
}
exports.createPlot = async (req, res, next) => { try { const farm = await farmForRequest(req, res); if (!farm) return; const plot = await Plot.create({ ...pick(req.body, plotFields), farm: farm._id }); return res.status(201).json({ success: true, data: plot }); } catch (error) { return next(error); } };
exports.listPlots = async (req, res, next) => { try { const farm = await farmForRequest(req, res); if (!farm) return; const plots = await Plot.find({ farm: farm._id }).sort({ createdAt: -1 }); return res.status(200).json({ success: true, data: plots }); } catch (error) { return next(error); } };
async function plotForRequest(req, res) { const farm = await farmForRequest(req, res); if (!farm) return null; if (invalidId(req.params.plotId, res)) return null; const plot = await Plot.findOne({ _id: req.params.plotId, farm: farm._id }); if (!plot) { res.status(404).json({ success: false, message: "Plot not found" }); return null; } return plot; }
exports.getPlot = async (req, res, next) => { try { const plot = await plotForRequest(req, res); if (plot) return res.status(200).json({ success: true, data: plot }); } catch (error) { return next(error); } };
exports.updatePlot = async (req, res, next) => { try { const plot = await plotForRequest(req, res); if (!plot) return; Object.assign(plot, pick(req.body, plotFields)); await plot.save(); return res.status(200).json({ success: true, data: plot }); } catch (error) { return next(error); } };
exports.setPlotStatus = async (req, res, next) => { try { const plot = await plotForRequest(req, res); if (!plot) return; if (!["ACTIVE", "INACTIVE"].includes(req.body.status)) return res.status(400).json({ success: false, message: "Status must be ACTIVE or INACTIVE" }); plot.status = req.body.status; await plot.save(); return res.status(200).json({ success: true, data: plot }); } catch (error) { return next(error); } };
exports.deletePlot = async (req, res, next) => { try { const plot = await plotForRequest(req, res); if (!plot) return; await plot.deleteOne(); return res.status(200).json({ success: true, message: "Plot deleted" }); } catch (error) { return next(error); } };
