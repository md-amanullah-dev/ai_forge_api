const redis = require('redis');

const ENV = require('@/config/env');

const { logger } = require('@/logger');

class RedisService {
  constructor(config = {}) {
    const isProd = process.env.NODE_ENV === 'production';

    let defaultConfig;
    if (isProd) {
      defaultConfig = {
        host: ENV.REDIS.HOST,
        port: ENV.REDIS.PORT,
        username: ENV.REDIS.USERNAME,
        password: ENV.REDIS.PASSWORD,
      };
    } else {
      defaultConfig = {
        host: ENV.REDIS.HOST || '127.0.0.1',
        port: ENV.REDIS.PORT || 6379,
      };
    }

    this.config = { ...defaultConfig, ...config };

    if (isProd) {
      // Create client with proper configuration format for redis node v4.7
      const connectionConfig = {
        socket: {
          host: this.config.host,
          port: this.config.port,
        },
      };

      if (this.config.username && this.config.password) {
        connectionConfig.username = this.config.username;
        connectionConfig.password = this.config.password;
      }

      this.client = redis.createClient(connectionConfig);
    } else {
      this.client = redis.createClient(this.config);
    }

    this.client.on('error', (err) => logger.error('Redis Client Error', { error: err.message, stack: err.stack }));
    // this.client.on('connect', () => logger.info('Connected to Redis'));
    // this.client.on('ready', () => logger.info('Redis is ready'));
  }

  async connect(print = false) {
    if (!this.client.isOpen) {
      try {
        await this.client.connect();
        if (print) logger.info('Redis client connected successfully');
      } catch (err) {
        logger.error('Failed to connect to Redis', { error: err.message, stack: err.stack });
        throw err;
      }
    }
  }

  async set(key, value, expire = 0, print = true) {
    await this.connect(print); // Pass print parameter to connect
    try {
      if (expire > 0) {
        await this.client.set(key, value, { EX: expire }); // Use EX for expiry in seconds
      } else {
        await this.client.set(key, value);
      }
      if (print) logger.info(`Key "${key}" set successfully.`);
    } catch (err) {
      if (print) logger.error(`Failed to set key "${key}" in Redis`, { key, error: err.message, stack: err.stack });
      throw err;
    }
  }

  async get(key, print = true) {
    await this.connect(print);
    try {
      const value = await this.client.get(key);
      if (print) {
        if (!value) {
          logger.info(`Key "${key}" not found in Redis.`);
        } else {
          logger.info(`Value for key "${key}" retrieved.`);
        }
      }
      // if (print) logger.debug(`Value for key "${key}" retrieved:`, value);
      return value;
    } catch (err) {
      if (print) logger.error(`Failed to get key "${key}" from Redis`, { key, error: err.message, stack: err.stack });
      throw err;
    }
  }

  async del(key, print = true) {
    await this.connect(print);
    try {
      const result = await this.client.del(key);
      if (print) logger.info(`Key "${key}" deleted from Redis.`);
      return result;
    } catch (err) {
      if (print) logger.error(`Failed to delete key "${key}" from Redis`, { key, error: err.message, stack: err.stack });
      throw err;
    }
  }

  async hset(key, field, value, print = true) {
    await this.connect(print);
    try {
      const result = await this.client.hSet(key, field, value);
      if (print) logger.info(`Hash field "${field}" set in key "${key}".`);
      return result;
    } catch (err) {
      if (print) logger.error(`Failed to set hash field "${field}" in key "${key}"`, { key, field, error: err.message, stack: err.stack });
      throw err;
    }
  }

  async hget(key, field, print = true) {
    await this.connect(print);
    try {
      const value = await this.client.hGet(key, field);
      if (print) logger.info(`Value for field "${field}" in key "${key}" retrieved`, { value });
      return value;
    } catch (err) {
      if (print) logger.error(`Failed to get field "${field}" in key "${key}"`, { key, field, error: err.message, stack: err.stack });
      throw err;
    }
  }

  async smembers(key, print = true) {
    await this.connect(print);
    try {
      const members = await this.client.sMembers(key);
      if (print) logger.info(`Members of set "${key}" retrieved`, { members });
      return members;
    } catch (err) {
      if (print) logger.error(`Failed to get members of set "${key}"`, { key, error: err.message, stack: err.stack });
      throw err;
    }
  }

  async sadd(key, value, print = true) {
    await this.connect(print);
    try {
      const result = await this.client.sAdd(key, value);
      if (print) logger.info(`Value "${value}" added to set "${key}".`);
      return result;
    } catch (err) {
      if (print) logger.error(`Failed to add value "${value}" to set "${key}"`, { key, value, error: err.message, stack: err.stack });
      throw err;
    }
  }

  quit(print = true) {
    if (this.client.isOpen) {
      this.client.quit();
      if (print) logger.info('Redis client disconnected');
    }
  }
}

// Create a singleton instance with default config
const redisObj = new RedisService();

// Export both the class and the singleton instance methods
module.exports = {
  RedisService,

  connect: (print = false) => redisObj.connect(print),
  set: (key, value, expire, print = true) => redisObj.set(key, value, expire, print),
  get: (key, print = true) => redisObj.get(key, print),
  del: (key, print = true) => redisObj.del(key, print),
  hset: (key, field, value, print = true) => redisObj.hset(key, field, value, print),
  hget: (key, field, print = true) => redisObj.hget(key, field, print),
  smembers: (key, print = true) => redisObj.smembers(key, print),
  sadd: (key, value, print = true) => redisObj.sadd(key, value, print),
  quit: (print = true) => redisObj.quit(print),
};
