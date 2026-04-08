const { CACHE } = require('@/config/constants');
const pool = require('@/config/db');

const RedisService = require('@/services/third_party/redis.service');

class RedisUtil {
  constructor(redisConfig = {}) {
    this.pool = pool;
    this.redisService = new RedisService(redisConfig);
  }

  async query(sql, params) {
    const [rows] = await this.pool.execute(sql, params);
    return rows;
  }

  async getFromCacheOrDb(redisKey, dbQuery, params = []) {
    const cacheResult = await this.redisService.get(redisKey);
    if (cacheResult) {
      return JSON.parse(cacheResult);
    }

    const dbResult = await this.query(dbQuery, params);
    await this.redisService.set(redisKey, JSON.stringify(dbResult), CACHE.DEFAULT_EXPIRY);
    return dbResult;
  }

  async invalidateCache(redisKey) {
    await this.redisService.del(redisKey);
  }
}

module.exports = RedisUtil;
