const test = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const FarmerProfile = require("../models/FarmerProfile");
const DealerProfile = require("../models/DealerProfile");
const Farm = require("../models/Farm");
const Plot = require("../models/Plot");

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

test("farm validates area, pincode, and GeoJSON coordinate order/ranges", async () => {
  const valid = new Farm({ farmer: userId, name: "North Farm", totalArea: 2, areaUnit: "ACRE", pincode: "560001", location: { type: "Point", coordinates: [77.5946, 12.9716] } });
  await valid.validate();
  assert.ok(Farm.schema.indexes().some(([fields]) => fields.location === "2dsphere"));

  const invalid = new Farm({ farmer: userId, name: "Bad Farm", totalArea: 0, areaUnit: "ACRE", pincode: "123", location: { type: "Point", coordinates: [200, 100] } });
  await assert.rejects(invalid.validate());
});

test("plot validates agricultural fields and scopes plot number to its farm", async () => {
  const valid = new Plot({ farm: userId, name: "Plot 1", plotNumber: "A-1", area: 1, areaUnit: "HECTARE", soilType: "LOAMY", soilPH: 6.5, irrigationType: "DRIP", waterSource: "BOREWELL" });
  await valid.validate();
  assert.ok(Plot.schema.indexes().some(([fields, options]) => fields.farm === 1 && fields.plotNumber === 1 && options.unique));

  const invalid = new Plot({ farm: userId, name: "Bad Plot", area: -1, areaUnit: "ACRE", soilPH: 15 });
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
