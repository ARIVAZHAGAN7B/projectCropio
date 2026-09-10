const router = require("express").Router();
const { authenticate, authorize } = require("../middleware/auth");
const { getFarmerProfile, upsertFarmerProfile } = require("../controllers/profileController");
router.use(authenticate, authorize("FARMER"));
router.route("/me").get(getFarmerProfile).put(upsertFarmerProfile);
module.exports = router;
