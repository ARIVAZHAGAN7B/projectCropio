const router = require("express").Router();
const { authenticate, authorize } = require("../middleware/auth");
const controller = require("../controllers/farmController");
const cropSeasonController = require("../controllers/cropSeasonController");

router.use(authenticate, authorize("FARMER"));
router.route("/").post(controller.createFarm).get(controller.listFarms);
router.route("/:farmId").get(controller.getFarm).put(controller.updateFarm).delete(controller.deleteFarm);
router.patch("/:farmId/status", controller.setFarmStatus);
router.route("/:farmId/plots").post(controller.createPlot).get(controller.listPlots);
router.route("/:farmId/plots/:plotId").get(controller.getPlot).put(controller.updatePlot).delete(controller.deletePlot);
router.patch("/:farmId/plots/:plotId/status", controller.setPlotStatus);
router.route("/:farmId/plots/:plotId/crop-seasons").post(cropSeasonController.createSeason).get(cropSeasonController.listSeasons);
router.route("/:farmId/plots/:plotId/crop-seasons/:seasonId").get(cropSeasonController.getSeason).put(cropSeasonController.updateSeason);
router.patch("/:farmId/plots/:plotId/crop-seasons/:seasonId/start", cropSeasonController.startSeason);
router.patch("/:farmId/plots/:plotId/crop-seasons/:seasonId/harvest", cropSeasonController.harvestSeason);
router.patch("/:farmId/plots/:plotId/crop-seasons/:seasonId/cancel", cropSeasonController.cancelSeason);
module.exports = router;
