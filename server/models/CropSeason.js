const mongoose = require("mongoose");

const cropSeasonSchema = new mongoose.Schema({
  plot: { type: mongoose.Schema.Types.ObjectId, ref: "Plot", required: true, index: true },
  crop: { type: mongoose.Schema.Types.ObjectId, ref: "Crop", required: true, index: true },
  variety: { type: String, trim: true },
  seasonName: { type: String, trim: true },
  seasonType: { type: String, enum: ["KHARIF", "RABI", "ZAID", "YEAR_ROUND", "OTHER"] },
  sowingDate: { type: Date, required: true },
  expectedHarvestDate: Date,
  actualHarvestDate: Date,
  area: { type: Number, required: true, min: [Number.EPSILON, "Crop area must be greater than zero"] },
  areaUnit: { type: String, required: true, enum: ["ACRE", "HECTARE"] },
  status: { type: String, required: true, enum: ["PLANNED", "ACTIVE", "HARVESTED", "CANCELLED"], default: "PLANNED" },
  notes: { type: String, trim: true },
}, { timestamps: true, collection: "crop_seasons" });

cropSeasonSchema.pre("validate", function validateDates() {
  if (this.expectedHarvestDate && this.expectedHarvestDate < this.sowingDate) throw new Error("Expected harvest date must be on or after sowing date");
  if (this.actualHarvestDate && this.actualHarvestDate < this.sowingDate) throw new Error("Actual harvest date must be on or after sowing date");
});

cropSeasonSchema.index({ plot: 1, status: 1 }, { unique: true, partialFilterExpression: { status: { $in: ["PLANNED", "ACTIVE"] } }, name: "one_current_crop_season_per_plot" });
module.exports = mongoose.model("CropSeason", cropSeasonSchema);
