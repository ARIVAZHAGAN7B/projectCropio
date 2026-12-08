const router = require("express").Router();
const multer = require("multer");
const { authenticate } = require("../middleware/auth");
const controller = require("../controllers/aiController");

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith("image/")) {
      cb(null, true);
    } else {
      cb(new Error("Only image files are allowed for leaf disease detection"));
    }
  },
});

router.get("/health", controller.health);
router.get("/models", controller.modelsInfo);
router.post("/crop-recommend", authenticate, controller.recommendCrop);
router.post("/disease-detect", authenticate, upload.single("image"), controller.detectDisease);
router.get("/history", authenticate, controller.history);

module.exports = router;
