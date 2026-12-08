const mongoose = require("mongoose");

const diseaseDetectionSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    plot: { type: mongoose.Schema.Types.ObjectId, ref: "Plot" },
    imageName: { type: String, required: true },
    mimeType: { type: String, required: true },
    imageSizeBytes: { type: Number, required: true },
    crop: { type: String },
    prediction: { type: String, required: true },
    rawLabel: { type: String },
    isHealthy: { type: Boolean, default: false },
    confidence: { type: Number, required: true },
    severity: { type: String, enum: ["NONE", "LOW", "MODERATE", "HIGH"], default: "MODERATE" },
    guidance: [{ type: String }],
    topPredictions: [
      {
        label: String,
        crop: String,
        disease: String,
        is_healthy: Boolean,
        confidence: Number,
      },
    ],
    modelVersion: { type: String, required: true },
    disclaimer: { type: String },
  },
  { timestamps: true, collection: "disease_detections" }
);

module.exports = mongoose.model("DiseaseDetection", diseaseDetectionSchema);
