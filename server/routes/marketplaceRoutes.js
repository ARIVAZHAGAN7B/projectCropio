const router = require("express").Router();
const { authenticate, authorize } = require("../middleware/auth");
const controller = require("../controllers/marketplaceController");

// Harvests (Farmers)
router
  .route("/harvests")
  .get(authenticate, authorize("FARMER"), controller.listHarvests)
  .post(authenticate, authorize("FARMER"), controller.createHarvest);

// Produce Marketplace (Farmers list, all authenticated users browse)
router
  .route("/marketplace/produce")
  .get(authenticate, controller.listProduceListings)
  .post(authenticate, authorize("FARMER"), controller.createProduceListing);

// Dealer Product Catalog & Atomic Inventory
router
  .route("/marketplace/products")
  .get(authenticate, controller.listDealerProducts)
  .post(authenticate, authorize("DEALER"), controller.createDealerProduct);

router.post(
  "/marketplace/products/:productId/purchase",
  authenticate,
  authorize("FARMER", "DEALER"),
  controller.purchaseDealerProduct
);

// Dealer Purchase Requirements
router
  .route("/requirements")
  .get(authenticate, controller.listRequirements)
  .post(authenticate, authorize("DEALER"), controller.createRequirement);

// Real-Time Inventory Matching
router.get("/marketplace/matches", authenticate, controller.getInventoryMatches);

// Live Produce Bidding & Counteroffers
router
  .route("/offers")
  .get(authenticate, controller.listOffers)
  .post(authenticate, authorize("DEALER", "FARMER"), controller.placeBid);

router.patch("/offers/:offerId/counter", authenticate, controller.counterOffer);
router.patch("/offers/:offerId/accept", authenticate, controller.acceptOffer);
router.patch("/offers/:offerId/reject", authenticate, controller.rejectOffer);

// Order State Machine & Payment Verification
router.get("/orders", authenticate, controller.listOrders);
router.patch("/orders/:orderId/transition", authenticate, controller.transitionOrder);
router.post("/orders/:orderId/verify-payment", authenticate, controller.verifyOrderPayment);

// Notifications
router.get("/notifications", authenticate, controller.listNotifications);
router.patch("/notifications/:notificationId/read", authenticate, controller.markNotificationRead);

module.exports = router;
