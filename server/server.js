require("dotenv").config();

const http = require("http");
const app = require("./app");
const connectDatabase = require("./config/database");
const { getRedisClient, getRedisStatus } = require("./config/redis");
const seedCrops = require("./services/seedCrops");
const { aggregationEngine } = require("./services/aggregation/aggregationEngine");
const { attachSocketServer } = require("./services/socketServer");

const PORT = process.env.PORT || 5000;

const startServer = async () => {
  await connectDatabase();
  await getRedisClient();
  console.log(`Cache backend: ${getRedisStatus().backend}`);

  await seedCrops();
  await aggregationEngine.seedHistoricalMarketPrices();

  const httpServer = http.createServer(app);
  const io = attachSocketServer(httpServer);
  app.set("io", io);

  httpServer.listen(PORT, () => {
    console.log(`Cropio API + Socket.IO running on port ${PORT}`);
  });
};

startServer();
