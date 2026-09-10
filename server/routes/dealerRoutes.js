const router = require("express").Router();
const { authenticate, authorize } = require("../middleware/auth");
const { getDealerProfile, upsertDealerProfile } = require("../controllers/profileController");
router.use(authenticate, authorize("DEALER"));
router.route("/me").get(getDealerProfile).put(upsertDealerProfile);
module.exports = router;
