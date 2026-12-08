const mongoose = require("mongoose");
const CropRecommendation = require("../models/CropRecommendation");
const DiseaseDetection = require("../models/DiseaseDetection");
const aiClient = require("../services/aiClient");

exports.health = async (req, res) => {
  try {
    const data = await aiClient.getAiHealth();
    return res.json({ success: true, data });
  } catch (error) {
    return res.status(503).json({
      success: false,
      message: "Decoupled FastAPI AI service is currently unreachable",
      detail: error.message,
    });
  }
};

exports.modelsInfo = async (req, res) => {
  try {
    const data = await aiClient.getModelsInfo();
    return res.json({ success: true, data });
  } catch (error) {
    return res.status(503).json({
      success: false,
      message: "Decoupled FastAPI AI service is currently unreachable",
      detail: error.message,
    });
  }
};

exports.recommendCrop = async (req, res, next) => {
  try {
    const requiredKeys = ["N", "P", "K", "temperature", "humidity", "ph", "rainfall"];
    const features = {};
    for (const key of requiredKeys) {
      const value = Number(req.body[key]);
      if (!Number.isFinite(value)) {
        return res.status(400).json({ success: false, message: `Valid numeric field '${key}' is required` });
      }
      features[key] = value;
    }

    const prediction = await aiClient.recommendCrop({
      ...features,
      top_k: Number(req.body.top_k || 3),
    });

    const record = await CropRecommendation.create({
      user: req.user._id,
      plot: mongoose.isValidObjectId(req.body.plotId) ? req.body.plotId : undefined,
      inputs: features,
      recommendedCrop: prediction.recommended_crop,
      confidence: prediction.confidence,
      recommendations: prediction.recommendations,
      modelVersion: prediction.model_version,
    });

    return res.status(201).json({ success: true, data: { ...prediction, recordId: record._id } });
  } catch (error) {
    if (error.cause?.code === "ECONNREFUSED" || error.name === "TimeoutError" || /unreachable|ECONNREFUSED/i.test(error.message)) {
      return res.status(503).json({ success: false, message: "AI microservice unavailable", detail: error.message });
    }
    return next(error);
  }
};

exports.detectDisease = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({ success: false, message: "Leaf image file ('image') is required" });
    }

    const prediction = await aiClient.detectDisease({
      buffer: req.file.buffer,
      filename: req.file.originalname,
      mimeType: req.file.mimetype,
    });

    const record = await DiseaseDetection.create({
      user: req.user._id,
      plot: mongoose.isValidObjectId(req.body.plotId) ? req.body.plotId : undefined,
      imageName: req.file.originalname,
      mimeType: req.file.mimetype,
      imageSizeBytes: req.file.size,
      crop: prediction.crop,
      prediction: prediction.prediction,
      rawLabel: prediction.raw_label,
      isHealthy: prediction.is_healthy,
      confidence: prediction.confidence,
      severity: prediction.severity,
      guidance: prediction.guidance,
      topPredictions: prediction.top_predictions,
      modelVersion: prediction.model_version,
      disclaimer: prediction.disclaimer,
    });

    return res.status(201).json({ success: true, data: { ...prediction, recordId: record._id } });
  } catch (error) {
    if (error.cause?.code === "ECONNREFUSED" || error.name === "TimeoutError" || /unreachable|ECONNREFUSED/i.test(error.message)) {
      return res.status(503).json({ success: false, message: "AI microservice unavailable", detail: error.message });
    }
    return next(error);
  }
};

exports.history = async (req, res, next) => {
  try {
    const [recommendations, detections] = await Promise.all([
      CropRecommendation.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(15),
      DiseaseDetection.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(15),
    ]);
    return res.json({ success: true, data: { recommendations, detections } });
  } catch (error) {
    return next(error);
  }
};
