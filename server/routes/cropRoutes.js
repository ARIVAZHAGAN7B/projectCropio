const router = require("express").Router();
const controller = require("../controllers/cropController");
router.get("/", controller.listCrops);
router.get("/:cropId", controller.getCrop);
module.exports = router;
