const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const FarmerProfile = require("../models/FarmerProfile");
const DealerProfile = require("../models/DealerProfile");

const userId = new mongoose.Types.ObjectId();

test("farmer profile validates its business rules and has a unique user index", async () => {
  const valid = new FarmerProfile({ user: userId, phone: "9876543210", pincode: "110001", experienceYears: 0, farmingType: "SMALL" });
  await valid.validate();
  assert.equal(valid.isVerified, false);
  assert.equal(valid.verificationStatus, "PENDING");
  assert.ok(FarmerProfile.schema.indexes().some(([fields, options]) => fields.user === 1 && options.unique));

  const invalid = new FarmerProfile({ user: new mongoose.Types.ObjectId(), phone: "123", pincode: "12345", experienceYears: -1, farmingType: "HUGE" });
  await assert.rejects(invalid.validate());
});

test("dealer profile requires business details and validates GST", async () => {
  const valid = new DealerProfile({ user: userId, businessName: "Green Supplies", businessType: "SEED", gstNumber: "27ABCDE1234F1Z5" });
  await valid.validate();
  assert.equal(valid.isVerified, false);
  assert.equal(valid.verificationStatus, "PENDING");
  assert.ok(DealerProfile.schema.indexes().some(([fields, options]) => fields.user === 1 && options.unique));

  const invalid = new DealerProfile({ user: new mongoose.Types.ObjectId(), businessName: "", businessType: "UNKNOWN", gstNumber: "invalid" });
  await assert.rejects(invalid.validate());
});
