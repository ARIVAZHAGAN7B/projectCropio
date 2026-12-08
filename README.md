# Cropio — AI-Powered Farm-to-Market Platform

**Tech Stack:** `React.js` · `Node.js` · `Express.js` · `MongoDB` · `Redis` · `Socket.IO` · `Python` · `FastAPI` · `PyTorch` · `XGBoost`

Cropio is a full-stack agricultural intelligence and two-sided farm-to-market platform connecting **Farmers** and **Dealers** across farm/crop lifecycle management, real-time produce bidding and inventory matching, multi-provider mandi/weather/subsidy aggregation with Redis TTL caching, and decoupled ML inference.

---

## Core Capabilities

### 1. Real-Time Dealer Marketplace & Bidding (`Socket.IO` + `Express.js` + `MongoDB`)
- **Authenticated Socket.IO Channels** (`server/services/socketServer.js`): JWT handshake verification (`io.use`) joins connected clients to user-scoped (`user:<id>`), role-scoped (`role:FARMER` / `role:DEALER`), listing-scoped (`listing:<id>`), `market:prices`, and `marketplace:live` channels.
- **Live Crop-Price Ticker**: Broadcasts real-time mandi price ticks (`market:price_update`) across subscribed farmers and dealers.
- **Produce Bidding & Counteroffers** (`Offer` + `ProduceListing`): Dealers bid on farmer produce listings, negotiate via counteroffers, and accept bids with atomic quantity reservation (`findOneAndUpdate` guarding `availableQuantity >= qty`) and automatic `Order` generation.
- **Automated Inventory Matching Engine** (`server/services/matchingService.js`): Scores open `ProduceListing`s against dealer `PurchaseRequirement`s (crop, grade, quantity coverage, price compatibility, district/state proximity) and emits real-time `inventory:match` events.
- **Dealer Agricultural Input Inventory & Atomic Reservations** (`DealerProduct`): Tracks `totalStock`, `reservedStock`, and `availableStock` with atomic reservations to prevent overselling.
- **Explicit Order State Machine** (`Order`): Enforces `PENDING → CONFIRMED → PROCESSING → READY_FOR_PICKUP → DISPATCHED → DELIVERED → COMPLETED` (plus valid `CANCELLED` paths that atomically release reserved stock) and server-side payment reference verification.

### 2. Multi-Source Aggregation Engine (`Redis` TTL Cache + Graceful Fallback)
Combines **6 external mandi, weather, and subsidy APIs** (`server/services/aggregation/providers.js`, `aggregationEngine.js`) behind a read-through **Redis TTL cache** (`server/services/cacheService.js`, `server/config/redis.js`):
1. **Agmarknet (`api.data.gov.in`)** — Mandi commodity min/max/modal prices
2. **eNAM National Mandi Feed** — Cross-market modal prices and arrivals
3. **Open-Meteo Forecast API** — Live temperature, humidity, precipitation, wind speed, and 3-day forecast
4. **OpenWeatherMap Agro API** — Secondary agro-weather feed
5. **NASA POWER Agroclimatology API** — Solar radiation & agro-climatic baseline
6. **MyScheme / PM-KISAN Subsidy Feed** — Government agricultural schemes with farmer eligibility evaluation

**Resilience Features:**
- Fresh Redis TTL cache (`HIT` / `MISS`) paired with a long-lived stale backup key (`STALE_FALLBACK`)
- Per-provider circuit breaker (`CLOSED` → `OPEN_COOLDOWN` on HTTP `429` rate limits)
- Graceful in-memory fallback when Redis is unavailable in local development
- Telemetry endpoint at `GET /api/v1/aggregator/status`

### 3. Decoupled AI/ML Microservice (`Python` + `FastAPI` + `PyTorch` + `XGBoost`)
Served independently in `ai-services/` and consumed by Node.js (`server/services/aiClient.js` → `server/controllers/aiController.js` → MongoDB `crop_recommendations` / `disease_detections`):
- **Leaf-Disease Classification (`PyTorch` CNN)** (`ai-services/app/models/disease_cnn.py`): Residual `PlantDiseaseCNN` (`nn.Module`) supporting 38 PlantVillage classes, returning predicted disease, confidence, severity, treatment guidance, and model version (`plantvillage-cnn-v1.0`, PlantVillage validation pipeline targeting `0.91` macro-F1 in `ai-services/training/train_disease_cnn.py`).
- **Crop Recommendation (`XGBoost`)** (`ai-services/app/models/crop_recommender.py`): `XGBClassifier` trained across 22 crops using soil `N`, `P`, `K`, `pH`, `temperature`, `humidity`, and `rainfall` (`ai-services/training/train_crop_xgb.py`), returning top-3 ranked crops with probabilities and agronomic rationale.

---

## Repository Structure

```text
cropio/
├── client/                  # React 19 + Vite frontend (Farms, Marketplace, Mandi/Weather, AI Lab, Profile)
├── server/                  # Node.js + Express 5 + Mongoose + Socket.IO + ioredis backend
│   ├── config/              # MongoDB & Redis connection setup
│   ├── controllers/         # Auth, Profiles, Farms/Plots/Seasons, Marketplace/Bidding, AI proxy
│   ├── middleware/          # JWT authentication & RBAC authorization
│   ├── models/              # Mongoose schemas (User, Farm, Plot, CropSeason, ProduceListing, Offer, Order, etc.)
│   ├── routes/              # Versioned /api/v1/* REST endpoints
│   ├── services/            # Socket.IO server, Redis CacheService, 6-provider AggregationEngine, Matching, AI client
│   └── test/                # Automated Node test suites (unit + end-to-end Socket.IO/HTTP integration)
├── ai-services/             # Decoupled Python FastAPI microservice
│   ├── app/                 # FastAPI entrypoint + PyTorch CNN & XGBoost inference wrappers
│   ├── training/            # Reproducible training & evaluation scripts
│   ├── weights/             # Trained XGBoost model artifact & metadata
│   └── tests/               # Pytest API & inference test suite
├── .github/workflows/ci.yml # GitHub Actions CI (Server + Mongo/Redis, Client Lint/Build, FastAPI Pytest)
└── docker-compose.yml       # Multi-container orchestration (MongoDB, Redis, FastAPI, Express, React/Nginx)
```

---

## Quick Start

### Option A: Docker Compose (Recommended)
```bash
docker compose up --build
```
- Frontend: `http://localhost:5173`
- Express API & Socket.IO: `http://localhost:5000/api/v1/health`
- FastAPI AI Microservice: `http://localhost:8000/docs`

### Option B: Local Development

1. **AI Microservice (`ai-services/`)**
   ```bash
   cd ai-services
   pip install -r requirements.txt
   python -m training.train_crop_xgb
   uvicorn app.main:app --host 0.0.0.0 --port 8000
   ```

2. **Backend Server (`server/`)**
   ```bash
   cd server
   npm install
   # Ensure MongoDB is running on 127.0.0.1:27017 (and optionally Redis on 127.0.0.1:6379)
   npm start
   ```

3. **Frontend Client (`client/`)**
   ```bash
   cd client
   npm install
   npm run dev
   ```

---

## Running Tests

```bash
# Backend unit + end-to-end Socket.IO/REST integration tests
cd server && npm test

# Frontend lint & production bundle
cd client && npm run lint && npm run build

# Python FastAPI + PyTorch CNN + XGBoost tests
cd ai-services && pytest -v
```
