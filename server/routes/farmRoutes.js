const router = require("express").Router();
const { authenticate, authorize } = require("../middleware/auth");
const controller = require("../controllers/farmController");

router.use(authenticate, authorize("FARMER"));
router.route("/").post(controller.createFarm).get(controller.listFarms);
router.route("/:farmId").get(controller.getFarm).put(controller.updateFarm).delete(controller.deleteFarm);
router.patch("/:farmId/status", controller.setFarmStatus);
router.route("/:farmId/plots").post(controller.createPlot).get(controller.listPlots);
router.route("/:farmId/plots/:plotId").get(controller.getPlot).put(controller.updatePlot).delete(controller.deletePlot);
router.patch("/:farmId/plots/:plotId/status", controller.setPlotStatus);
module.exports = router;
