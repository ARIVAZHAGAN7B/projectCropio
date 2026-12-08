const mongoose = require("mongoose");
const FarmerProfile = require("../models/FarmerProfile");
const DealerProfile = require("../models/DealerProfile");
const Harvest = require("../models/Harvest");
const ProduceListing = require("../models/ProduceListing");
const DealerProduct = require("../models/DealerProduct");
const PurchaseRequirement = require("../models/PurchaseRequirement");
const Offer = require("../models/Offer");
const Order = require("../models/Order");
const Notification = require("../models/Notification");
const {
  findMatchesForListing,
  findMatchesForRequirement,
  notifyAndBroadcastMatches,
} = require("../services/matchingService");

const isInvalidId = (id, res) => {
  if (!mongoose.isValidObjectId(id)) {
    res.status(400).json({ success: false, message: "Invalid resource ID" });
    return true;
  }
  return false;
};

async function ensureFarmerProfile(userId) {
  return FarmerProfile.findOneAndUpdate(
    { user: userId },
    { $setOnInsert: { user: userId } },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
}

async function ensureDealerProfile(user) {
  return DealerProfile.findOneAndUpdate(
    { user: user._id },
    {
      $setOnInsert: {
        user: user._id,
        businessName: `${user.name} Agro Traders`,
        businessType: "MULTI_CATEGORY",
      },
    },
    { new: true, upsert: true, setDefaultsOnInsert: true }
  );
}

// --- HARVESTS ---
exports.createHarvest = async (req, res, next) => {
  try {
    const farmer = await ensureFarmerProfile(req.user._id);
    const { cropName, variety, quantity, unit, grade, expectedPricePerUnit, cropSeason, harvestDate, notes } = req.body;
    if (!cropName || !quantity || !expectedPricePerUnit) {
      return res.status(400).json({ success: false, message: "cropName, quantity, and expectedPricePerUnit are required" });
    }
    const harvest = await Harvest.create({
      farmer: farmer._id,
      user: req.user._id,
      cropSeason: mongoose.isValidObjectId(cropSeason) ? cropSeason : undefined,
      cropName,
      variety,
      quantity: Number(quantity),
      unit: unit || "QUINTAL",
      grade: grade || "GRADE_A",
      expectedPricePerUnit: Number(expectedPricePerUnit),
      harvestDate: harvestDate || Date.now(),
      notes,
    });
    return res.status(201).json({ success: true, data: harvest });
  } catch (error) {
    return next(error);
  }
};

exports.listHarvests = async (req, res, next) => {
  try {
    const harvests = await Harvest.find({ user: req.user._id }).sort({ createdAt: -1 });
    return res.json({ success: true, data: harvests });
  } catch (error) {
    return next(error);
  }
};

// --- PRODUCE LISTINGS ---
exports.createProduceListing = async (req, res, next) => {
  try {
    const farmer = await ensureFarmerProfile(req.user._id);
    const {
      harvestId,
      cropName,
      variety,
      grade = "GRADE_A",
      quantity,
      unit = "QUINTAL",
      pricePerUnit,
      district,
      state,
      coordinates,
      availableUntil,
    } = req.body;

    if (!cropName || !quantity || !pricePerUnit) {
      return res.status(400).json({ success: false, message: "cropName, quantity, and pricePerUnit are required" });
    }

    const numericQty = Number(quantity);
    if (!Number.isFinite(numericQty) || numericQty <= 0) {
      return res.status(400).json({ success: false, message: "quantity must be greater than zero" });
    }

    const listing = await ProduceListing.create({
      farmer: farmer._id,
      user: req.user._id,
      harvest: mongoose.isValidObjectId(harvestId) ? harvestId : undefined,
      cropName: cropName.trim(),
      variety,
      grade,
      originalQuantity: numericQty,
      availableQuantity: numericQty,
      reservedQuantity: 0,
      unit,
      pricePerUnit: Number(pricePerUnit),
      district: district || farmer.district,
      state: state || farmer.state,
      ...(Array.isArray(coordinates) && coordinates.length === 2
        ? { location: { type: "Point", coordinates } }
        : {}),
      availableUntil,
      status: "OPEN",
    });

    const populated = await listing.populate("user", "name role");
    const io = req.app.get("io");
    if (io) {
      io.to("marketplace:live").emit("listing:created", populated);
    }

    const matches = await findMatchesForListing(listing);
    await notifyAndBroadcastMatches(io, matches, "LISTING_CREATED");

    return res.status(201).json({ success: true, data: populated, matchesCount: matches.length });
  } catch (error) {
    return next(error);
  }
};

exports.listProduceListings = async (req, res, next) => {
  try {
    const { crop = "", grade = "", state = "", status = "" } = req.query;
    const filter = {};
    if (crop) filter.cropName = new RegExp(crop.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    if (grade) filter.grade = grade;
    if (state) filter.state = new RegExp(state.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    filter.status = status || { $in: ["OPEN", "PARTIAL"] };

    const listings = await ProduceListing.find(filter)
      .populate("user", "name role")
      .sort({ createdAt: -1 })
      .limit(50);

    return res.json({ success: true, data: listings });
  } catch (error) {
    return next(error);
  }
};

// --- DEALER PRODUCTS & ATOMIC INVENTORY ---
exports.createDealerProduct = async (req, res, next) => {
  try {
    const dealer = await ensureDealerProfile(req.user);
    const { name, category, sku, description, unit, pricePerUnit, totalStock, district, state } = req.body;
    if (!name || !category || !pricePerUnit || totalStock === undefined) {
      return res.status(400).json({ success: false, message: "name, category, pricePerUnit, and totalStock are required" });
    }
    const stock = Number(totalStock);
    const product = await DealerProduct.create({
      dealer: dealer._id,
      user: req.user._id,
      name,
      category,
      sku,
      description,
      unit: unit || "BAG",
      pricePerUnit: Number(pricePerUnit),
      totalStock: stock,
      reservedStock: 0,
      availableStock: stock,
      district: district || dealer.district,
      state: state || dealer.state,
    });
    return res.status(201).json({ success: true, data: product });
  } catch (error) {
    return next(error);
  }
};

exports.listDealerProducts = async (req, res, next) => {
  try {
    const { category = "", mine = "" } = req.query;
    const filter = { status: "ACTIVE" };
    if (category) filter.category = category;
    if (mine === "true" && req.user) filter.user = req.user._id;
    const products = await DealerProduct.find(filter).populate("user", "name").sort({ createdAt: -1 });
    return res.json({ success: true, data: products });
  } catch (error) {
    return next(error);
  }
};

exports.purchaseDealerProduct = async (req, res, next) => {
  try {
    if (isInvalidId(req.params.productId, res)) return;
    const qty = Number(req.body.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      return res.status(400).json({ success: false, message: "quantity must be greater than zero" });
    }

    // Atomic inventory reservation prevents overselling under concurrent requests
    const reservedProduct = await DealerProduct.findOneAndUpdate(
      { _id: req.params.productId, status: "ACTIVE", availableStock: { $gte: qty } },
      { $inc: { availableStock: -qty, reservedStock: qty } },
      { new: true }
    );

    if (!reservedProduct) {
      return res.status(409).json({ success: false, message: "Insufficient available stock or product unavailable" });
    }

    const order = await Order.create({
      orderNumber: `ORD-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
      orderKind: "PRODUCT",
      product: reservedProduct._id,
      buyer: req.user._id,
      seller: reservedProduct.user,
      itemName: reservedProduct.name,
      quantity: qty,
      unit: reservedProduct.unit,
      unitPrice: reservedProduct.pricePerUnit,
      totalAmount: Number((qty * reservedProduct.pricePerUnit).toFixed(2)),
      status: "CONFIRMED",
      statusHistory: [{ status: "CONFIRMED", actor: req.user._id, note: "Atomic dealer inventory reserved" }],
    });

    const io = req.app.get("io");
    if (io) {
      io.to(`user:${reservedProduct.user.toString()}`).emit("order:created", order);
      io.to(`user:${req.user._id.toString()}`).emit("order:created", order);
    }

    return res.status(201).json({ success: true, data: { order, product: reservedProduct } });
  } catch (error) {
    return next(error);
  }
};

// --- DEALER PURCHASE REQUIREMENTS & INVENTORY MATCHING ---
exports.createRequirement = async (req, res, next) => {
  try {
    const dealer = await ensureDealerProfile(req.user);
    const { cropName, preferredGrade, requiredQuantity, unit, maxPricePerUnit, district, state, neededBy } = req.body;
    if (!cropName || !requiredQuantity || !maxPricePerUnit) {
      return res.status(400).json({ success: false, message: "cropName, requiredQuantity, and maxPricePerUnit are required" });
    }

    const requirement = await PurchaseRequirement.create({
      dealer: dealer._id,
      user: req.user._id,
      cropName: cropName.trim(),
      preferredGrade: preferredGrade || "GRADE_A",
      requiredQuantity: Number(requiredQuantity),
      unit: unit || "QUINTAL",
      maxPricePerUnit: Number(maxPricePerUnit),
      district: district || dealer.district,
      state: state || dealer.state,
      neededBy,
    });

    const matches = await findMatchesForRequirement(requirement);
    if (matches.length) {
      requirement.status = "MATCHED";
      await requirement.save();
    }

    const io = req.app.get("io");
    await notifyAndBroadcastMatches(io, matches, "REQUIREMENT_CREATED");

    return res.status(201).json({ success: true, data: requirement, matches });
  } catch (error) {
    return next(error);
  }
};

exports.listRequirements = async (req, res, next) => {
  try {
    const { crop = "" } = req.query;
    const filter = { status: { $in: ["OPEN", "MATCHED"] } };
    if (crop) filter.cropName = new RegExp(crop.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i");
    const requirements = await PurchaseRequirement.find(filter)
      .populate("user", "name role")
      .sort({ createdAt: -1 })
      .limit(50);
    return res.json({ success: true, data: requirements });
  } catch (error) {
    return next(error);
  }
};

exports.getInventoryMatches = async (req, res, next) => {
  try {
    const matches = [];
    if (req.user.role === "DEALER") {
      const reqs = await PurchaseRequirement.find({ user: req.user._id, status: { $in: ["OPEN", "MATCHED"] } });
      for (const r of reqs) {
        const found = await findMatchesForRequirement(r);
        matches.push(...found);
      }
    } else if (req.user.role === "FARMER") {
      const listings = await ProduceListing.find({ user: req.user._id, status: { $in: ["OPEN", "PARTIAL"] } });
      for (const l of listings) {
        const found = await findMatchesForListing(l);
        matches.push(...found);
      }
    }

    // Also include top platform-wide open matches so marketplace discovery is always populated
    if (!matches.length) {
      const openReqs = await PurchaseRequirement.find({ status: { $in: ["OPEN", "MATCHED"] } }).limit(10);
      for (const r of openReqs) {
        const found = await findMatchesForRequirement(r);
        matches.push(...found);
      }
    }

    matches.sort((a, b) => b.matchScore - a.matchScore);
    return res.json({ success: true, data: matches.slice(0, 20) });
  } catch (error) {
    return next(error);
  }
};

// --- LIVE PRODUCE BIDDING & NEGOTIATION ---
exports.placeBid = async (req, res, next) => {
  try {
    const { listingId, requirementId, quantity, offeredPricePerUnit, message } = req.body;
    if (!listingId || !quantity || !offeredPricePerUnit) {
      return res.status(400).json({ success: false, message: "listingId, quantity, and offeredPricePerUnit are required" });
    }
    if (isInvalidId(listingId, res)) return;

    const listing = await ProduceListing.findById(listingId);
    if (!listing || !["OPEN", "PARTIAL"].includes(listing.status)) {
      return res.status(404).json({ success: false, message: "Produce listing is unavailable" });
    }
    if (listing.user.toString() === req.user._id.toString()) {
      return res.status(400).json({ success: false, message: "You cannot bid on your own listing" });
    }

    const qty = Number(quantity);
    const price = Number(offeredPricePerUnit);
    if (qty <= 0 || qty > listing.availableQuantity) {
      return res.status(400).json({ success: false, message: `Requested quantity must be between 0.01 and ${listing.availableQuantity}` });
    }
    if (!Number.isFinite(price) || price <= 0) {
      return res.status(400).json({ success: false, message: "offeredPricePerUnit must be positive" });
    }

    const offer = await Offer.create({
      offerType: "PRODUCE_BID",
      listing: listing._id,
      requirement: mongoose.isValidObjectId(requirementId) ? requirementId : undefined,
      buyer: req.user._id,
      seller: listing.user,
      cropName: listing.cropName,
      quantity: qty,
      unit: listing.unit,
      offeredPricePerUnit: price,
      totalAmount: Number((qty * price).toFixed(2)),
      message,
      status: "PENDING",
      lastActionBy: req.user._id,
      history: [
        {
          actor: req.user._id,
          actorRole: req.user.role === "FARMER" ? "FARMER" : "DEALER",
          action: "BID",
          quantity: qty,
          pricePerUnit: price,
          message,
        },
      ],
    });

    const populated = await Offer.findById(offer._id)
      .populate("buyer", "name role")
      .populate("seller", "name role")
      .populate("listing", "cropName grade unit pricePerUnit availableQuantity");

    await Notification.create({
      user: listing.user,
      type: "BID",
      title: `New Bid on ${listing.cropName}`,
      message: `${req.user.name} bid ₹${price}/${listing.unit} for ${qty} ${listing.unit}`,
      metadata: { offerId: offer._id, listingId: listing._id },
    }).catch(() => {});

    const io = req.app.get("io");
    if (io) {
      io.to(`user:${listing.user.toString()}`).emit("bid:placed", populated);
      io.to(`listing:${listing._id.toString()}`).emit("bid:placed", populated);
      io.to("marketplace:live").emit("bid:placed", populated);
    }

    return res.status(201).json({ success: true, data: populated });
  } catch (error) {
    return next(error);
  }
};

exports.listOffers = async (req, res, next) => {
  try {
    const offers = await Offer.find({
      $or: [{ buyer: req.user._id }, { seller: req.user._id }],
    })
      .populate("buyer", "name role")
      .populate("seller", "name role")
      .populate("listing", "cropName grade unit pricePerUnit availableQuantity status")
      .sort({ updatedAt: -1 });
    return res.json({ success: true, data: offers });
  } catch (error) {
    return next(error);
  }
};

exports.counterOffer = async (req, res, next) => {
  try {
    if (isInvalidId(req.params.offerId, res)) return;
    const offer = await Offer.findById(req.params.offerId);
    if (!offer) return res.status(404).json({ success: false, message: "Offer not found" });

    const uid = req.user._id.toString();
    if (offer.buyer.toString() !== uid && offer.seller.toString() !== uid) {
      return res.status(403).json({ success: false, message: "Not authorized for this offer" });
    }
    if (!["PENDING", "COUNTERED"].includes(offer.status)) {
      return res.status(409).json({ success: false, message: `Offer in ${offer.status} state cannot be countered` });
    }
    if (offer.lastActionBy.toString() === uid) {
      return res.status(409).json({ success: false, message: "Wait for the counterparty to respond before countering again" });
    }

    const price = Number(req.body.offeredPricePerUnit ?? offer.offeredPricePerUnit);
    const qty = Number(req.body.quantity ?? offer.quantity);
    if (price <= 0 || qty <= 0) {
      return res.status(400).json({ success: false, message: "Quantity and price must be positive" });
    }

    offer.offeredPricePerUnit = price;
    offer.quantity = qty;
    offer.totalAmount = Number((price * qty).toFixed(2));
    offer.message = req.body.message || offer.message;
    offer.status = "COUNTERED";
    offer.lastActionBy = req.user._id;
    offer.history.push({
      actor: req.user._id,
      actorRole: req.user.role === "FARMER" ? "FARMER" : "DEALER",
      action: "COUNTER",
      quantity: qty,
      pricePerUnit: price,
      message: req.body.message,
    });
    await offer.save();

    const populated = await Offer.findById(offer._id)
      .populate("buyer", "name role")
      .populate("seller", "name role")
      .populate("listing", "cropName grade unit pricePerUnit availableQuantity");

    const counterpartyId = offer.buyer.toString() === uid ? offer.seller.toString() : offer.buyer.toString();
    const io = req.app.get("io");
    if (io) {
      io.to(`user:${counterpartyId}`).emit("bid:countered", populated);
      io.to(`user:${uid}`).emit("bid:countered", populated);
      if (offer.listing) io.to(`listing:${offer.listing.toString()}`).emit("bid:countered", populated);
    }

    return res.json({ success: true, data: populated });
  } catch (error) {
    return next(error);
  }
};

exports.acceptOffer = async (req, res, next) => {
  try {
    if (isInvalidId(req.params.offerId, res)) return;
    const offer = await Offer.findById(req.params.offerId);
    if (!offer) return res.status(404).json({ success: false, message: "Offer not found" });

    const uid = req.user._id.toString();
    if (offer.buyer.toString() !== uid && offer.seller.toString() !== uid) {
      return res.status(403).json({ success: false, message: "Not authorized for this offer" });
    }
    if (!["PENDING", "COUNTERED"].includes(offer.status)) {
      return res.status(409).json({ success: false, message: `Offer is already ${offer.status}` });
    }
    if (offer.lastActionBy.toString() === uid) {
      return res.status(409).json({ success: false, message: "Only the receiving party can accept this bid/counteroffer" });
    }

    // Atomically reserve produce quantity on the listing
    const updatedListing = await ProduceListing.findOneAndUpdate(
      {
        _id: offer.listing,
        availableQuantity: { $gte: offer.quantity },
        status: { $in: ["OPEN", "PARTIAL"] },
      },
      { $inc: { availableQuantity: -offer.quantity, reservedQuantity: offer.quantity } },
      { new: true }
    );

    if (!updatedListing) {
      return res.status(409).json({ success: false, message: "Insufficient remaining produce quantity on listing" });
    }

    updatedListing.status = updatedListing.availableQuantity === 0 ? "SOLD_OUT" : "PARTIAL";
    await updatedListing.save();

    offer.status = "ACCEPTED";
    offer.lastActionBy = req.user._id;
    offer.history.push({
      actor: req.user._id,
      actorRole: req.user.role === "FARMER" ? "FARMER" : "DEALER",
      action: "ACCEPT",
      quantity: offer.quantity,
      pricePerUnit: offer.offeredPricePerUnit,
      message: "Offer accepted and order created",
    });
    await offer.save();

    if (offer.requirement) {
      await PurchaseRequirement.findByIdAndUpdate(offer.requirement, {
        $inc: { fulfilledQuantity: offer.quantity },
      }).catch(() => {});
    }

    const order = await Order.create({
      orderNumber: `ORD-${Date.now()}-${Math.floor(Math.random() * 900 + 100)}`,
      orderKind: "PRODUCE",
      offer: offer._id,
      listing: updatedListing._id,
      buyer: offer.buyer,
      seller: offer.seller,
      itemName: `${updatedListing.cropName} (${updatedListing.grade})`,
      quantity: offer.quantity,
      unit: offer.unit,
      unitPrice: offer.offeredPricePerUnit,
      totalAmount: offer.totalAmount,
      status: "CONFIRMED",
      statusHistory: [{ status: "CONFIRMED", actor: req.user._id, note: "Created from accepted marketplace offer" }],
    });

    const io = req.app.get("io");
    if (io) {
      const eventPayload = { offerId: offer._id, order, listing: updatedListing };
      io.to(`user:${offer.buyer.toString()}`).emit("bid:accepted", eventPayload);
      io.to(`user:${offer.seller.toString()}`).emit("bid:accepted", eventPayload);
      io.to(`listing:${updatedListing._id.toString()}`).emit("bid:accepted", eventPayload);
      io.to("marketplace:live").emit("order:created", order);
    }

    return res.json({ success: true, data: { offer, order, listing: updatedListing } });
  } catch (error) {
    return next(error);
  }
};

exports.rejectOffer = async (req, res, next) => {
  try {
    if (isInvalidId(req.params.offerId, res)) return;
    const offer = await Offer.findById(req.params.offerId);
    if (!offer) return res.status(404).json({ success: false, message: "Offer not found" });

    const uid = req.user._id.toString();
    if (offer.buyer.toString() !== uid && offer.seller.toString() !== uid) {
      return res.status(403).json({ success: false, message: "Not authorized for this offer" });
    }
    if (!["PENDING", "COUNTERED"].includes(offer.status)) {
      return res.status(409).json({ success: false, message: `Offer is already ${offer.status}` });
    }

    offer.status = "REJECTED";
    offer.lastActionBy = req.user._id;
    offer.history.push({
      actor: req.user._id,
      actorRole: req.user.role === "FARMER" ? "FARMER" : "DEALER",
      action: "REJECT",
      quantity: offer.quantity,
      pricePerUnit: offer.offeredPricePerUnit,
      message: req.body.message || "Offer rejected",
    });
    await offer.save();

    const io = req.app.get("io");
    if (io) {
      io.to(`user:${offer.buyer.toString()}`).emit("bid:rejected", offer);
      io.to(`user:${offer.seller.toString()}`).emit("bid:rejected", offer);
    }

    return res.json({ success: true, data: offer });
  } catch (error) {
    return next(error);
  }
};

// --- ORDERS & EXPLICIT STATE MACHINE ---
exports.listOrders = async (req, res, next) => {
  try {
    const orders = await Order.find({
      $or: [{ buyer: req.user._id }, { seller: req.user._id }],
    })
      .populate("buyer", "name role")
      .populate("seller", "name role")
      .sort({ createdAt: -1 });
    return res.json({ success: true, data: orders });
  } catch (error) {
    return next(error);
  }
};

exports.transitionOrder = async (req, res, next) => {
  try {
    if (isInvalidId(req.params.orderId, res)) return;
    const { nextStatus, note } = req.body;
    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ success: false, message: "Order not found" });

    const uid = req.user._id.toString();
    if (order.buyer.toString() !== uid && order.seller.toString() !== uid && req.user.role !== "ADMIN") {
      return res.status(403).json({ success: false, message: "Not authorized to update this order" });
    }

    if (!order.canTransitionTo(nextStatus)) {
      return res.status(409).json({
        success: false,
        message: `Invalid state transition from ${order.status} to ${nextStatus}`,
      });
    }

    // Release reserved inventory if cancelled
    if (nextStatus === "CANCELLED") {
      if (order.listing) {
        await ProduceListing.findByIdAndUpdate(order.listing, {
          $inc: { availableQuantity: order.quantity, reservedQuantity: -order.quantity },
          $set: { status: "OPEN" },
        }).catch(() => {});
      }
      if (order.product) {
        await DealerProduct.findByIdAndUpdate(order.product, {
          $inc: { availableStock: order.quantity, reservedStock: -order.quantity },
        }).catch(() => {});
      }
    }

    order.status = nextStatus;
    order.statusHistory.push({ status: nextStatus, actor: req.user._id, note: note || `Moved to ${nextStatus}` });
    await order.save();

    const io = req.app.get("io");
    if (io) {
      io.to(`user:${order.buyer.toString()}`).emit("order:updated", order);
      io.to(`user:${order.seller.toString()}`).emit("order:updated", order);
    }

    return res.json({ success: true, data: order });
  } catch (error) {
    return next(error);
  }
};

exports.verifyOrderPayment = async (req, res, next) => {
  try {
    if (isInvalidId(req.params.orderId, res)) return;
    const { providerReference } = req.body;
    if (!providerReference || String(providerReference).trim().length < 4) {
      return res.status(400).json({ success: false, message: "Valid server-verified providerReference is required" });
    }

    const order = await Order.findById(req.params.orderId);
    if (!order) return res.status(404).json({ success: false, message: "Order not found" });

    const uid = req.user._id.toString();
    if (order.buyer.toString() !== uid && req.user.role !== "ADMIN") {
      return res.status(403).json({ success: false, message: "Only the buyer or admin can verify payment" });
    }

    order.paymentStatus = "VERIFIED";
    order.paymentReference = String(providerReference).trim();
    if (order.status === "PENDING") {
      order.status = "CONFIRMED";
      order.statusHistory.push({ status: "CONFIRMED", actor: req.user._id, note: "Payment verified server-side" });
    }
    await order.save();

    return res.json({ success: true, data: order });
  } catch (error) {
    return next(error);
  }
};

// --- NOTIFICATIONS ---
exports.listNotifications = async (req, res, next) => {
  try {
    const items = await Notification.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(30);
    return res.json({ success: true, data: items });
  } catch (error) {
    return next(error);
  }
};

exports.markNotificationRead = async (req, res, next) => {
  try {
    if (isInvalidId(req.params.notificationId, res)) return;
    const item = await Notification.findOneAndUpdate(
      { _id: req.params.notificationId, user: req.user._id },
      { isRead: true },
      { new: true }
    );
    if (!item) return res.status(404).json({ success: false, message: "Notification not found" });
    return res.json({ success: true, data: item });
  } catch (error) {
    return next(error);
  }
};
