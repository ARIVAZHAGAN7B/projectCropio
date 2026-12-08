const ProduceListing = require("../models/ProduceListing");
const PurchaseRequirement = require("../models/PurchaseRequirement");
const Notification = require("../models/Notification");

const GRADE_RANK = { GRADE_A: 3, GRADE_B: 2, GRADE_C: 1 };

function computeMatchScore(listing, requirement) {
  const sameCrop =
    listing.cropName.trim().toLowerCase() === requirement.cropName.trim().toLowerCase();
  if (!sameCrop) return 0;

  let score = 40; // Base score for matching crop

  // Grade compatibility
  const listingRank = GRADE_RANK[listing.grade] || 1;
  const reqRank = GRADE_RANK[requirement.preferredGrade] || 1;
  if (listingRank >= reqRank) {
    score += 20;
  } else {
    score += 8;
  }

  // Quantity coverage
  const remainingNeed = Math.max(0.01, requirement.requiredQuantity - (requirement.fulfilledQuantity || 0));
  const coverageRatio = Math.min(1, listing.availableQuantity / remainingNeed);
  score += Math.round(coverageRatio * 15);

  // Price compatibility
  if (listing.pricePerUnit <= requirement.maxPricePerUnit) {
    score += 15;
  } else if (listing.pricePerUnit <= requirement.maxPricePerUnit * 1.15) {
    score += 7; // Within 15% negotiation band
  }

  // Location proximity
  if (
    listing.district &&
    requirement.district &&
    listing.district.trim().toLowerCase() === requirement.district.trim().toLowerCase()
  ) {
    score += 10;
  } else if (
    listing.state &&
    requirement.state &&
    listing.state.trim().toLowerCase() === requirement.state.trim().toLowerCase()
  ) {
    score += 5;
  }

  return Math.min(100, score);
}

async function findMatchesForRequirement(requirement) {
  const listings = await ProduceListing.find({
    status: { $in: ["OPEN", "PARTIAL"] },
    availableQuantity: { $gt: 0 },
    cropName: new RegExp(`^${requirement.cropName.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
  })
    .populate("user", "name role")
    .lean();

  return listings
    .map((listing) => ({
      listing,
      requirement,
      matchScore: computeMatchScore(listing, requirement),
    }))
    .filter((m) => m.matchScore >= 55)
    .sort((a, b) => b.matchScore - a.matchScore);
}

async function findMatchesForListing(listing) {
  const requirements = await PurchaseRequirement.find({
    status: { $in: ["OPEN", "MATCHED"] },
    cropName: new RegExp(`^${listing.cropName.trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`, "i"),
  })
    .populate("user", "name role")
    .lean();

  return requirements
    .map((requirement) => ({
      listing,
      requirement,
      matchScore: computeMatchScore(listing, requirement),
    }))
    .filter((m) => m.matchScore >= 55)
    .sort((a, b) => b.matchScore - a.matchScore);
}

async function notifyAndBroadcastMatches(io, matches, triggerKind) {
  if (!matches.length) return;

  for (const match of matches.slice(0, 5)) {
    const targetUserId =
      triggerKind === "LISTING_CREATED" ? match.requirement.user?._id || match.requirement.user : match.listing.user?._id || match.listing.user;

    if (!targetUserId) continue;

    const note = await Notification.create({
      user: targetUserId,
      type: "MATCH",
      title: `Inventory Match (${match.matchScore}%): ${match.listing.cropName}`,
      message: `${match.listing.availableQuantity} ${match.listing.unit} of ${match.listing.cropName} (${match.listing.grade}) at ₹${match.listing.pricePerUnit}/${match.listing.unit}`,
      metadata: {
        listingId: match.listing._id,
        requirementId: match.requirement._id,
        matchScore: match.matchScore,
      },
    }).catch(() => null);

    if (io) {
      const payload = {
        listingId: match.listing._id,
        requirementId: match.requirement._id,
        cropName: match.listing.cropName,
        grade: match.listing.grade,
        availableQuantity: match.listing.availableQuantity,
        unit: match.listing.unit,
        pricePerUnit: match.listing.pricePerUnit,
        matchScore: match.matchScore,
        notificationId: note?._id,
        matchedAt: new Date().toISOString(),
      };
      io.to(`user:${targetUserId.toString()}`).emit("inventory:match", payload);
      io.to("marketplace:live").emit("inventory:match", payload);
    }
  }
}

module.exports = {
  computeMatchScore,
  findMatchesForRequirement,
  findMatchesForListing,
  notifyAndBroadcastMatches,
};
