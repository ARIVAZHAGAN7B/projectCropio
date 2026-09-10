const mongoose = require("mongoose");

const pointSchema = new mongoose.Schema(
  {
    type: { type: String, enum: ["Point"], required: true },
    coordinates: { type: [Number], required: true, validate: { validator: (value) => Array.isArray(value) && value.length === 2 && value[0] >= -180 && value[0] <= 180 && value[1] >= -90 && value[1] <= 90, message: "Location must contain valid [longitude, latitude] coordinates" } },
  },
  { _id: false }
);

const plotSchema = new mongoose.Schema(
  {
    farm: { type: mongoose.Schema.Types.ObjectId, ref: "Farm", required: true, index: true },
    name: { type: String, required: [true, "Plot name is required"], trim: true },
    plotNumber: { type: String, trim: true },
    area: { type: Number, required: true, min: [Number.EPSILON, "Plot area must be greater than zero"] },
    areaUnit: { type: String, required: true, enum: ["ACRE", "HECTARE"] },
    soilType: { type: String, enum: ["ALLUVIAL", "BLACK", "RED", "LATERITE", "SANDY", "CLAY", "LOAMY", "SILTY", "OTHER"] },
    soilPH: { type: Number, min: [0, "Soil pH must be between 0 and 14"], max: [14, "Soil pH must be between 0 and 14"] },
    nitrogen: { type: Number }, phosphorus: { type: Number }, potassium: { type: Number },
    irrigationType: { type: String, enum: ["RAINFED", "DRIP", "SPRINKLER", "FLOOD", "FURROW", "OTHER"] },
    waterSource: { type: String, enum: ["RAINFALL", "BOREWELL", "WELL", "CANAL", "RIVER", "RESERVOIR", "TANK", "OTHER"] },
    location: pointSchema,
    description: { type: String, trim: true },
    status: { type: String, enum: ["ACTIVE", "INACTIVE"], default: "ACTIVE" },
  },
  { timestamps: true, collection: "plots" }
);

plotSchema.index({ farm: 1, plotNumber: 1 }, { unique: true, partialFilterExpression: { plotNumber: { $type: "string" } } });
module.exports = mongoose.model("Plot", plotSchema);
