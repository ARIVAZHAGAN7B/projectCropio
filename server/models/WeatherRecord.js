const mongoose = require("mongoose");

const weatherRecordSchema = new mongoose.Schema(
  {
    district: { type: String, trim: true, index: true },
    state: { type: String, trim: true },
    latitude: { type: Number, required: true },
    longitude: { type: Number, required: true },
    temperatureC: { type: Number, required: true },
    humidityPct: { type: Number, required: true },
    precipitationMm: { type: Number, default: 0 },
    windSpeedKmh: { type: Number, default: 0 },
    solarRadiationMjM2: { type: Number, default: null },
    forecastSummary: { type: String, trim: true },
    providersUsed: [{ type: String }],
    cacheStatus: { type: String, enum: ["HIT", "MISS", "STALE_FALLBACK", "BASELINE_FALLBACK"], default: "MISS" },
    observedAt: { type: Date, default: Date.now, index: true },
  },
  { timestamps: true, collection: "weather_records" }
);

module.exports = mongoose.model("WeatherRecord", weatherRecordSchema);
