const mongoose = require("mongoose");

const cropRecommendationSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    plot: { type: mongoose.Schema.Types.ObjectId, ref: "Plot" },
    inputs: {
      N: { type: Number, required: true },
      P: { type: Number, required: true },
      K: { type: Number, required: true },
      temperature: { type: Number, required: true },
      humidity: { type: Number, required: true },
      ph: { type: Number, required: true },
      rainfall: { type: Number, required: true },
    },
    recommendedCrop: { type: String, required: true },
    confidence: { type: Number, required: true },
    recommendations: [
      {
        crop: String,
        crop_key: String,
        confidence: Number,
        rationale: [String],
      },
    ],
    modelVersion: { type: String, required: true },
  },
  { timestamps: true, collection: "crop_recommendations" }
);

module.exports = mongoose.model("CropRecommendation", cropRecommendationSchema);
