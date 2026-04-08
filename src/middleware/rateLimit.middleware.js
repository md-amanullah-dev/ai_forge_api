const { MAX_REQUESTS_PER_MINUTE } = require('@/config/constants');

const { MessageCode } = require('@/types');

const { response } = require('@/utils/response.util');

const rateLimit = new Map();

const rateLimiter = (req, res, next) => {
  const ip = req.ip;
  const limit = MAX_REQUESTS_PER_MINUTE; // requests per minute
  const windowMs = 60 * 1000; // 1 minute in milliseconds

  if (!rateLimit.has(ip)) {
    rateLimit.set(ip, {
      count: 0,
      startTime: Date.now(),
    });
  }

  const ipData = rateLimit.get(ip);
  const now = Date.now();
  const timePassed = now - ipData.startTime;

  if (timePassed > windowMs) {
    ipData.count = 1;
    ipData.startTime = now;
  } else {
    ipData.count++;
  }

  if (ipData.count > limit) {
    const errorData = {
      error: MessageCode.TOO_MANY_REQUESTS,
      message: 'Too many requests, please try again later.',
    };
    return response(errorData, res);
  }

  next();
};

module.exports = rateLimiter;
