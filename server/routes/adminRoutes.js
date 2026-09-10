const router = require("express").Router();
const { authenticate, authorize } = require("../middleware/auth");
const { verifyProfile } = require("../controllers/profileController");
const FarmerProfile = require("../models/FarmerProfile");
const DealerProfile = require("../models/DealerProfile");
router.use(authenticate, authorize("ADMIN"));
router.patch("/farmers/:profileId/verification", verifyProfile(FarmerProfile));
router.patch("/dealers/:profileId/verification", verifyProfile(DealerProfile));
module.exports = router;
