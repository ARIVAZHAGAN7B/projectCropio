const { getRedisClient, getRedisStatus } = require("../config/redis");

class CacheService {
  constructor() {
    this.memoryStore = new Map();
    this.metrics = {
      hits: 0,
      misses: 0,
      staleFallbacks: 0,
      writes: 0,
    };
  }

  _readMemory(key) {
    const entry = this.memoryStore.get(key);
    if (!entry) return null;
    if (Date.now() > entry.expiresAt) {
      this.memoryStore.delete(key);
      return null;
    }
    return entry.value;
  }

  _writeMemory(key, value, ttlSeconds) {
    this.memoryStore.set(key, {
      value,
      expiresAt: Date.now() + ttlSeconds * 1000,
    });
  }

  async get(key) {
    const redis = await getRedisClient();
    if (redis) {
      try {
        const raw = await redis.get(key);
        if (raw) return JSON.parse(raw);
      } catch {
        // Fall through to memory store if Redis read fails mid-request
      }
    }
    return this._readMemory(key);
  }

  async set(key, value, ttlSeconds = 300) {
    this.metrics.writes += 1;
    this._writeMemory(key, value, ttlSeconds);

    const redis = await getRedisClient();
    if (redis) {
      try {
        await redis.set(key, JSON.stringify(value), "EX", ttlSeconds);
        return "redis";
      } catch {
        // Memory cache already updated above
      }
    }
    return "memory";
  }

  async del(key) {
    this.memoryStore.delete(key);
    const redis = await getRedisClient();
    if (redis) {
      try {
        await redis.del(key);
      } catch {
        // Ignore Redis delete failure during fallback
      }
    }
  }

  /**
   * Read-through cache with Redis TTL + stale-backup graceful fallback
   * to absorb upstream API rate limits (HTTP 429) or transient outages.
   */
  async getOrFetchWithFallback({
    key,
    ttlSeconds = 300,
    staleTtlSeconds = 86400,
    fetcher,
  }) {
    const fresh = await this.get(key);
    if (fresh !== null) {
      this.metrics.hits += 1;
      return {
        data: fresh,
        cacheStatus: "HIT",
        cacheBackend: getRedisStatus().backend,
        ttlSeconds,
      };
    }

    this.metrics.misses += 1;
    const staleKey = `${key}:stale`;

    try {
      const freshData = await fetcher();
      await this.set(key, freshData, ttlSeconds);
      await this.set(staleKey, freshData, staleTtlSeconds);
      return {
        data: freshData,
        cacheStatus: "MISS",
        cacheBackend: getRedisStatus().backend,
        ttlSeconds,
      };
    } catch (error) {
      const stale = await this.get(staleKey);
      if (stale !== null) {
        this.metrics.staleFallbacks += 1;
        return {
          data: stale,
          cacheStatus: "STALE_FALLBACK",
          cacheBackend: getRedisStatus().backend,
          ttlSeconds,
          upstreamError: error.message,
        };
      }
      throw error;
    }
  }

  getMetrics() {
    return {
      ...this.metrics,
      ...getRedisStatus(),
      memoryEntries: this.memoryStore.size,
    };
  }

  resetForTests() {
    this.memoryStore.clear();
    this.metrics = { hits: 0, misses: 0, staleFallbacks: 0, writes: 0 };
  }
}

module.exports = new CacheService();
