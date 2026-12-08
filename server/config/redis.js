const Redis = require("ioredis");

let client = null;
let redisAvailable = false;
let lastError = null;

function createRedisClient() {
  if (client) return client;

  const url = process.env.REDIS_URL || "redis://127.0.0.1:6379";
  client = new Redis(url, {
    lazyConnect: true,
    maxRetriesPerRequest: 1,
    connectTimeout: 800,
    retryStrategy: () => null, // Fail fast and let CacheService fall back gracefully
    enableOfflineQueue: false,
  });

  client.on("ready", () => {
    redisAvailable = true;
    lastError = null;
  });

  client.on("error", (err) => {
    redisAvailable = false;
    lastError = err.message;
  });

  client.on("end", () => {
    redisAvailable = false;
  });

  return client;
}

async function getRedisClient() {
  if (process.env.DISABLE_REDIS === "true") {
    return null;
  }

  const instance = createRedisClient();
  if (instance.status === "ready") {
    redisAvailable = true;
    return instance;
  }

  if (instance.status === "wait") {
    try {
      await instance.connect();
      redisAvailable = true;
      return instance;
    } catch (err) {
      redisAvailable = false;
      lastError = err.message;
      return null;
    }
  }

  return redisAvailable ? instance : null;
}

function getRedisStatus() {
  return {
    backend: redisAvailable ? "redis" : "memory-fallback",
    connected: redisAvailable,
    url: process.env.REDIS_URL || "redis://127.0.0.1:6379",
    lastError: redisAvailable ? null : lastError,
  };
}

async function closeRedis() {
  if (client) {
    try {
      await client.quit();
    } catch {
      client.disconnect();
    }
    client = null;
    redisAvailable = false;
  }
}

module.exports = {
  getRedisClient,
  getRedisStatus,
  closeRedis,
};
