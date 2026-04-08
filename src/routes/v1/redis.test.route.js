const router = require('express').Router();

const { logger } = require('@/logger');

const redisService = require('@/services/third_party/redis.service');

// Route to check if Redis is connected
router.get('/redis-check', async (req, res) => {
  try {
    await redisService.connect();
    await redisService.set('test-key', 'Hello, Redis!', 60);
    const value = await redisService.get('test-key');
    res.json({ success: true, value });
  } catch (err) {
    logger.error('Error during Redis operation:', err);
    res.status(500).json({ success: false, error: err.message });
  }
});

// Route to test Redis set and get for a dynamic key-value
router.post('/redis-set', async (req, res) => {
  const { key, value, expire } = req.body;

  if (!key || !value) {
    return res.status(400).json({
      success: false,
      message: 'Key and value are required!',
    });
  }

  try {
    await redisService.connect();
    await redisService.set(key, value, expire || 0);
    res.json({
      success: true,
      message: `Key "${key}" set successfully in Redis.`,
    });
  } catch (error) {
    logger.error('Redis error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to set key in Redis.',
      error: error.message,
    });
  }
});

router.get('/redis-get/:key', async (req, res) => {
  const { key } = req.params;

  try {
    await redisService.connect();
    const value = await redisService.get(key);
    if (value) {
      res.json({
        success: true,
        message: `Value for key "${key}" retrieved successfully.`,
        value,
      });
    } else {
      res.status(404).json({
        success: false,
        message: `Key "${key}" not found in Redis.`,
      });
    }
  } catch (error) {
    logger.error('Redis error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to retrieve key from Redis.',
      error: error.message,
    });
  }
});

module.exports = router;
