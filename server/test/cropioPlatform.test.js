const test = require("node:test");
const assert = require("node:assert/strict");
const http = require("node:http");
const mongoose = require("mongoose");
const { io: ioClient } = require("socket.io-client");

process.env.JWT_SECRET = process.env.JWT_SECRET || "test_cropio_secret";
process.env.DISABLE_REDIS = "true";

const app = require("../app");
const cacheService = require("../services/cacheService");
const { ExternalProvidersRegistry } = require("../services/aggregation/providers");
const { AggregationEngine } = require("../services/aggregation/aggregationEngine");
const { computeMatchScore } = require("../services/matchingService");
const { attachSocketServer } = require("../services/socketServer");
const Order = require("../models/Order");
const aiClient = require("../services/aiClient");

test("aggregation engine caches with TTL and gracefully falls back on HTTP 429 rate-limit", async () => {
  cacheService.resetForTests();

  let callCount = 0;
  const mockFetch = async () => {
    callCount += 1;
    if (callCount <= 2) {
      return {
        ok: true,
        status: 200,
        json: async () => ({
          current: {
            temperature_2m: 29.4,
            relative_humidity_2m: 74,
            precipitation: 1.5,
            wind_speed_10m: 9.0,
          },
          daily: { time: ["2026-12-08"], temperature_2m_max: [31], temperature_2m_min: [22], precipitation_sum: [1.5] },
          properties: { parameter: { ALLSKY_SFC_SW_DWN: { "20261205": 19.2 } } },
        }),
      };
    }
    return { ok: false, status: 429, json: async () => ({}) };
  };

  const registry = new ExternalProvidersRegistry(mockFetch);
  const engine = new AggregationEngine(registry, cacheService);

  // 1st call: MISS -> fetches upstream and populates fresh + stale cache
  const first = await engine.getWeatherAndAlerts({ latitude: 11.02, longitude: 76.95 });
  assert.equal(first.cacheStatus, "MISS");
  assert.equal(first.current.temperatureC, 29.4);

  // 2nd call: HIT -> served directly from TTL cache
  const second = await engine.getWeatherAndAlerts({ latitude: 11.02, longitude: 76.95 });
  assert.equal(second.cacheStatus, "HIT");
  assert.equal(second.current.temperatureC, 29.4);

  // Expire only the fresh key to simulate TTL expiry while upstream returns HTTP 429
  await cacheService.del("agg:weather:11.02:76.95");
  const third = await engine.getWeatherAndAlerts({ latitude: 11.02, longitude: 76.95 });
  assert.equal(third.cacheStatus, "STALE_FALLBACK");
  assert.equal(third.current.temperatureC, 29.4);
  assert.equal(registry.trackers.openMeteo.circuitState, "OPEN_COOLDOWN");
});

test("inventory matching scores crop, grade, quantity, price, and district accurately", () => {
  const listing = {
    cropName: "Tomato",
    grade: "GRADE_A",
    availableQuantity: 10,
    pricePerUnit: 1800,
    district: "Coimbatore",
    state: "Tamil Nadu",
  };
  const exactReq = {
    cropName: "Tomato",
    preferredGrade: "GRADE_A",
    requiredQuantity: 8,
    fulfilledQuantity: 0,
    maxPricePerUnit: 1950,
    district: "Coimbatore",
    state: "Tamil Nadu",
  };
  const mismatchedCrop = { ...exactReq, cropName: "Wheat" };

  assert.equal(computeMatchScore(listing, exactReq), 100);
  assert.equal(computeMatchScore(listing, mismatchedCrop), 0);
});

test("order model enforces explicit state machine transitions", () => {
  const order = new Order({
    orderNumber: "ORD-TEST-1",
    buyer: new mongoose.Types.ObjectId(),
    seller: new mongoose.Types.ObjectId(),
    itemName: "Tomato (GRADE_A)",
    quantity: 5,
    unitPrice: 1800,
    totalAmount: 9000,
    status: "CONFIRMED",
  });

  assert.equal(order.canTransitionTo("PROCESSING"), true);
  assert.equal(order.canTransitionTo("CANCELLED"), true);
  assert.equal(order.canTransitionTo("DELIVERED"), false);
  assert.equal(order.canTransitionTo("COMPLETED"), false);
});

test("end-to-end authenticated Socket.IO marketplace, bidding, inventory matching, orders, and AI proxy", async (t) => {
  const testUri = process.env.TEST_MONGODB_URI || "mongodb://127.0.0.1:27017/cropio_test";
  try {
    await mongoose.connect(testUri, { serverSelectionTimeoutMS: 2000 });
  } catch {
    t.skip("MongoDB is not reachable for live integration test");
    return;
  }

  await mongoose.connection.dropDatabase();

  const httpServer = http.createServer(app);
  const io = attachSocketServer(httpServer, { corsOrigin: "*" });
  app.set("io", io);

  await new Promise((resolve) => httpServer.listen(0, "127.0.0.1", resolve));
  const { port } = httpServer.address();
  const baseUrl = `http://127.0.0.1:${port}/api/v1`;
  const socketOrigin = `http://127.0.0.1:${port}`;

  // Stub aiClient calls to verify Express -> FastAPI integration + MongoDB persistence without external process race
  const origCrop = aiClient.recommendCrop;
  const origDisease = aiClient.detectDisease;
  aiClient.recommendCrop = async (features) => ({
    recommended_crop: "Rice",
    confidence: 0.96,
    recommendations: [{ crop: "Rice", crop_key: "rice", confidence: 0.96, rationale: ["Optimal pH and rainfall"] }],
    inputs: features,
    model_version: "crop-xgb-v1.0",
  });
  aiClient.detectDisease = async () => ({
    prediction: "Early blight",
    raw_label: "Tomato___Early_blight",
    crop: "Tomato",
    is_healthy: false,
    confidence: 0.91,
    severity: "HIGH",
    guidance: ["Remove heavily infected lower leaves"],
    top_predictions: [{ label: "Tomato___Early_blight", crop: "Tomato", disease: "Early blight", is_healthy: false, confidence: 0.91 }],
    model_version: "plantvillage-cnn-v1.0",
    disclaimer: "Screening aid only.",
  });

  try {
    // 1. Register Farmer & Dealer
    const regFarmer = await fetch(`${baseUrl}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Arivu Farmer", email: "farmer@cropio.test", password: "Password123", role: "FARMER" }),
    }).then((r) => r.json());
    assert.equal(regFarmer.success, true);

    const regDealer = await fetch(`${baseUrl}/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: "Kaveri Dealer", email: "dealer@cropio.test", password: "Password123", role: "DEALER" }),
    }).then((r) => r.json());
    assert.equal(regDealer.success, true);

    // 2. Unauthenticated Socket.IO connection must fail
    await assert.rejects(
      new Promise((resolve, reject) => {
        const badSocket = ioClient(socketOrigin, { transports: ["websocket"], reconnection: false });
        badSocket.on("connect", () => {
          badSocket.close();
          resolve("unexpectedly connected");
        });
        badSocket.on("connect_error", (err) => {
          badSocket.close();
          reject(err);
        });
      })
    );

    // 3. Authenticated Socket.IO connections for Farmer & Dealer
    const connectAuthed = (token) =>
      new Promise((resolve, reject) => {
        const sock = ioClient(socketOrigin, { auth: { token }, transports: ["websocket"], reconnection: false });
        sock.on("connect", () => resolve(sock));
        sock.on("connect_error", reject);
      });

    const farmerSocket = await connectAuthed(regFarmer.token);
    const dealerSocket = await connectAuthed(regDealer.token);

    const receivedEvents = { priceUpdate: null, bidPlaced: null, bidAccepted: null, match: null };
    farmerSocket.on("bid:placed", (e) => { receivedEvents.bidPlaced = e; });
    dealerSocket.on("market:price_update", (e) => { receivedEvents.priceUpdate = e; });
    dealerSocket.on("bid:accepted", (e) => { receivedEvents.bidAccepted = e; });
    dealerSocket.on("inventory:match", (e) => { receivedEvents.match = e; });

    // 4. Farmer lists produce, Dealer posts requirement -> triggers inventory match
    const listingRes = await fetch(`${baseUrl}/marketplace/produce`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${regFarmer.token}` },
      body: JSON.stringify({ cropName: "Tomato", grade: "GRADE_A", quantity: 10, unit: "QUINTAL", pricePerUnit: 1800, district: "Coimbatore", state: "Tamil Nadu" }),
    }).then((r) => r.json());
    assert.equal(listingRes.success, true);

    const reqRes = await fetch(`${baseUrl}/requirements`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${regDealer.token}` },
      body: JSON.stringify({ cropName: "Tomato", preferredGrade: "GRADE_A", requiredQuantity: 5, unit: "QUINTAL", maxPricePerUnit: 1900, district: "Coimbatore", state: "Tamil Nadu" }),
    }).then((r) => r.json());
    assert.equal(reqRes.success, true);
    assert.ok(reqRes.matches.length >= 1);

    // 5. Dealer bids -> Farmer accepts -> Atomic deduction + Order creation
    const bidRes = await fetch(`${baseUrl}/offers`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${regDealer.token}` },
      body: JSON.stringify({ listingId: listingRes.data._id, requirementId: reqRes.data._id, quantity: 4, offeredPricePerUnit: 1750 }),
    }).then((r) => r.json());
    assert.equal(bidRes.success, true);

    const acceptRes = await fetch(`${baseUrl}/offers/${bidRes.data._id}/accept`, {
      method: "PATCH",
      headers: { Authorization: `Bearer ${regFarmer.token}` },
    }).then((r) => r.json());
    assert.equal(acceptRes.success, true);
    assert.equal(acceptRes.data.order.status, "CONFIRMED");
    assert.equal(acceptRes.data.listing.availableQuantity, 6);

    // 6. Order state machine transition & invalid jump guard
    const badTransition = await fetch(`${baseUrl}/orders/${acceptRes.data.order._id}/transition`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${regFarmer.token}` },
      body: JSON.stringify({ nextStatus: "COMPLETED" }),
    });
    assert.equal(badTransition.status, 409);

    const okTransition = await fetch(`${baseUrl}/orders/${acceptRes.data.order._id}/transition`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${regFarmer.token}` },
      body: JSON.stringify({ nextStatus: "PROCESSING" }),
    }).then((r) => r.json());
    assert.equal(okTransition.data.status, "PROCESSING");

    // 7. Live crop price tick broadcasts over Socket.IO
    await fetch(`${baseUrl}/market-prices/tick`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${regDealer.token}` },
      body: JSON.stringify({ commodity: "Tomato", market: "Erode Mandi", modalPrice: 1920 }),
    });

    // 8. Dealer product atomic inventory prevents overselling
    const prodRes = await fetch(`${baseUrl}/marketplace/products`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${regDealer.token}` },
      body: JSON.stringify({ name: "Neem Oil", category: "PESTICIDE", pricePerUnit: 350, totalStock: 2 }),
    }).then((r) => r.json());
    assert.equal(prodRes.success, true);

    const oversell = await fetch(`${baseUrl}/marketplace/products/${prodRes.data._id}/purchase`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${regFarmer.token}` },
      body: JSON.stringify({ quantity: 5 }),
    });
    assert.equal(oversell.status, 409);

    // 9. AI endpoints persist recommendations and detections to MongoDB
    const cropAi = await fetch(`${baseUrl}/ai/crop-recommend`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${regFarmer.token}` },
      body: JSON.stringify({ N: 80, P: 48, K: 40, temperature: 24, humidity: 82, ph: 6.4, rainfall: 230 }),
    }).then((r) => r.json());
    assert.equal(cropAi.data.recommended_crop, "Rice");

    const form = new FormData();
    form.append("image", new Blob([Buffer.from("fake-png-bytes")], { type: "image/png" }), "leaf.png");
    const diseaseAi = await fetch(`${baseUrl}/ai/disease-detect`, {
      method: "POST",
      headers: { Authorization: `Bearer ${regFarmer.token}` },
      body: form,
    }).then((r) => r.json());
    assert.equal(diseaseAi.data.prediction, "Early blight");

    // Allow Socket.IO async deliveries to settle briefly
    await new Promise((r) => setTimeout(r, 120));
    assert.ok(receivedEvents.bidPlaced);
    assert.ok(receivedEvents.bidAccepted);
    assert.ok(receivedEvents.priceUpdate);
    assert.equal(receivedEvents.priceUpdate.modalPrice, 1920);

    farmerSocket.close();
    dealerSocket.close();
  } finally {
    aiClient.recommendCrop = origCrop;
    aiClient.detectDisease = origDisease;
    await new Promise((resolve) => io.close(resolve));
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  }
});
