const mongoose = require("mongoose");
const FarmerProfile = require("../models/FarmerProfile");
const Farm = require("../models/Farm");
const Plot = require("../models/Plot");
const Crop = require("../models/Crop");
const CropSeason = require("../models/CropSeason");

const editableFields = ["crop", "variety", "seasonName", "seasonType", "sowingDate", "expectedHarvestDate", "area", "areaUnit", "notes"];
const pick = (body, fields) => Object.fromEntries(fields.filter((field) => Object.hasOwn(body || {}, field)).map((field) => [field, body[field]]));
const hectares = (area, unit) => unit === "ACRE" ? area * 0.40468564224 : area;

async function ownedPlot(req, res) {
  const { farmId, plotId } = req.params;
  if (![farmId, plotId].every(mongoose.isValidObjectId)) { res.status(400).json({ success: false, message: "Invalid farm or plot ID" }); return null; }
  const farmer = await FarmerProfile.findOne({ user: req.user._id });
  const farm = farmer && await Farm.findOne({ _id: farmId, farmer: farmer._id });
  const plot = farm && await Plot.findOne({ _id: plotId, farm: farm._id });
  if (!plot) { res.status(404).json({ success: false, message: "Plot not found" }); return null; }
  return plot;
}
async function validateValues(values, plot) {
  if (!mongoose.isValidObjectId(values.crop)) throw new Error("Invalid crop ID");
  const crop = await Crop.findOne({ _id: values.crop, isActive: true });
  if (!crop) throw new Error("Crop not found or inactive");
  if (values.variety && !crop.varieties.some((variety) => variety.name === values.variety)) throw new Error("Variety does not belong to the selected crop");
  if (hectares(values.area, values.areaUnit) > hectares(plot.area, plot.areaUnit)) throw new Error("Crop area cannot exceed the plot area");
  const sowingDate = new Date(values.sowingDate);
  if (Number.isNaN(sowingDate.valueOf())) throw new Error("A valid sowing date is required");
  if (values.expectedHarvestDate && new Date(values.expectedHarvestDate) < sowingDate) throw new Error("Expected harvest date must be on or after sowing date");
  return crop;
}
const sendError = (res, error) => res.status(400).json({ success: false, message: error.message });

exports.createSeason = async (req, res, next) => {
  try {
    const plot = await ownedPlot(req, res); if (!plot) return;
    const values = pick(req.body, editableFields);
    await validateValues(values, plot);
    const season = await CropSeason.create({ ...values, plot: plot._id, status: "PLANNED" });
    await season.populate("crop");
    return res.status(201).json({ success: true, data: season });
  } catch (error) { if (error.code === 11000) return res.status(409).json({ success: false, message: "This plot already has a planned or active crop season" }); if (error.name !== "ValidationError") return sendError(res, error); return next(error); }
};
exports.listSeasons = async (req, res, next) => { try { const plot = await ownedPlot(req, res); if (!plot) return; return res.json({ success: true, data: await CropSeason.find({ plot: plot._id }).populate("crop").sort({ sowingDate: -1, createdAt: -1 }) }); } catch (error) { return next(error); } };
async function ownedSeason(req, res) {
  const plot = await ownedPlot(req, res); if (!plot) return null;
  if (!mongoose.isValidObjectId(req.params.seasonId)) { res.status(400).json({ success: false, message: "Invalid crop season ID" }); return null; }
  const season = await CropSeason.findOne({ _id: req.params.seasonId, plot: plot._id }).populate("crop");
  if (!season) { res.status(404).json({ success: false, message: "Crop season not found" }); return null; }
  return { plot, season };
}
exports.getSeason = async (req, res, next) => { try { const result = await ownedSeason(req, res); if (result) return res.json({ success: true, data: result.season }); } catch (error) { return next(error); } };
exports.updateSeason = async (req, res, next) => {
  try {
    const result = await ownedSeason(req, res); if (!result) return;
    if (["HARVESTED", "CANCELLED"].includes(result.season.status)) return res.status(409).json({ success: false, message: "Completed or cancelled crop seasons cannot be edited" });
    const values = { ...result.season.toObject(), crop: result.season.crop._id || result.season.crop, ...pick(req.body, editableFields) };
    await validateValues(values, result.plot);
    Object.assign(result.season, pick(req.body, editableFields)); await result.season.save(); await result.season.populate("crop");
    return res.json({ success: true, data: result.season });
  } catch (error) { return sendError(res, error); }
};
async function transition(req, res, next, from, to) {
  try {
    const result = await ownedSeason(req, res); if (!result) return;
    if (result.season.status !== from) return res.status(409).json({ success: false, message: `Only ${from} crop seasons can be ${to.toLowerCase()}` });
    if (to === "HARVESTED") { const date = req.body.actualHarvestDate ? new Date(req.body.actualHarvestDate) : new Date(); if (Number.isNaN(date.valueOf()) || date < result.season.sowingDate) return res.status(400).json({ success: false, message: "Actual harvest date must be on or after sowing date" }); result.season.actualHarvestDate = date; }
    result.season.status = to; await result.season.save(); await result.season.populate("crop");
    return res.json({ success: true, data: result.season });
  } catch (error) { return next(error); }
}
exports.startSeason = (req, res, next) => transition(req, res, next, "PLANNED", "ACTIVE");
exports.harvestSeason = (req, res, next) => transition(req, res, next, "ACTIVE", "HARVESTED");
exports.cancelSeason = async (req, res, next) => {
  try { const result = await ownedSeason(req, res); if (!result) return; if (!["PLANNED", "ACTIVE"].includes(result.season.status)) return res.status(409).json({ success: false, message: "Only planned or active crop seasons can be cancelled" }); result.season.status = "CANCELLED"; await result.season.save(); await result.season.populate("crop"); return res.json({ success: true, data: result.season }); } catch (error) { return next(error); }
};
