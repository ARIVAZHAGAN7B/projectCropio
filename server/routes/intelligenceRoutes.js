const router = require("express").Router();
const { authenticate } = require("../middleware/auth");
const FarmerProfile = require("../models/FarmerProfile");
const MarketPrice = require("../models/MarketPrice");
const FarmAlert = require("../models/FarmAlert");
const { aggregationEngine } = require("../services/aggregation/aggregationEngine");

// Public or authenticated aggregated mandi prices with Redis TTL caching
router.get("/market-prices", async (req, res, next) => {
  try {
    const { commodity = "", state = "" } = req.query;
    const data = await aggregationEngine.getMandiPrices({ commodity, state });
    return res.json({ success: true, data });
  } catch (error) {
    return next(error);
  }
});

router.get("/market-prices/trends", async (req, res, next) => {
  try {
    const { commodity = "Tomato" } = req.query;
    const records = await MarketPrice.find({
      commodity: new RegExp(`^${commodity.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
    })
      .sort({ observedAt: 1 })
      .limit(30);

    return res.json({ success: true, data: records });
  } catch (error) {
    return next(error);
  }
});

// Publish a live crop price update & broadcast over authenticated Socket.IO market:prices room
router.post("/market-prices/tick", authenticate, async (req, res, next) => {
  try {
    const { commodity, market = "Erode Mandi", state = "Tamil Nadu", modalPrice, minPrice, maxPrice } = req.body;
    if (!commodity || modalPrice === undefined) {
      return res.status(400).json({ success: false, message: "commodity and modalPrice are required" });
    }

    const numericModal = Number(modalPrice);
    if (!Number.isFinite(numericModal) || numericModal <= 0) {
      return res.status(400).json({ success: false, message: "modalPrice must be a positive number" });
    }

    const record = await MarketPrice.create({
      commodity: commodity.trim(),
      market: market.trim(),
      state: state.trim(),
      minPrice: Number(minPrice ?? Math.round(numericModal * 0.92)),
      maxPrice: Number(maxPrice ?? Math.round(numericModal * 1.08)),
      modalPrice: numericModal,
      source: `Live-Tick (${req.user.role})`,
      observedAt: new Date(),
    });

    const io = req.app.get("io");
    if (io) {
      io.to("market:prices").emit("market:price_update", {
        commodity: record.commodity,
        market: record.market,
        state: record.state,
        modalPrice: record.modalPrice,
        minPrice: record.minPrice,
        maxPrice: record.maxPrice,
        unit: record.unit,
        observedAt: record.observedAt,
        source: record.source,
      });
    }

    return res.status(201).json({ success: true, data: record });
  } catch (error) {
    return next(error);
  }
});

router.get("/weather", async (req, res, next) => {
  try {
    const { latitude = 11.0168, longitude = 76.9558, district = "Coimbatore", state = "Tamil Nadu" } = req.query;
    const data = await aggregationEngine.getWeatherAndAlerts({ latitude, longitude, district, state });
    return res.json({ success: true, data });
  } catch (error) {
    return next(error);
  }
});

router.get("/farm-alerts", authenticate, async (req, res, next) => {
  try {
    const alerts = await FarmAlert.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(20);
    return res.json({ success: true, data: alerts });
  } catch (error) {
    return next(error);
  }
});

router.get("/government-schemes", async (req, res, next) => {
  try {
    const { state = "", category = "" } = req.query;
    let farmerProfile = null;
    if (req.headers.authorization?.startsWith("Bearer ")) {
      try {
        const jwt = require("jsonwebtoken");
        const payload = jwt.verify(req.headers.authorization.slice(7), process.env.JWT_SECRET);
        if (payload?.userId) {
          farmerProfile = await FarmerProfile.findOne({ user: payload.userId });
        }
      } catch {
        // Optional auth for public scheme browsing
      }
    }

    const data = await aggregationEngine.getGovernmentSchemes({ farmerProfile, state, category });
    return res.json({ success: true, data });
  } catch (error) {
    return next(error);
  }
});

router.get("/aggregator/status", (req, res) => {
  return res.json({
    success: true,
    data: aggregationEngine.getStatus(),
  });
});

module.exports = router;
