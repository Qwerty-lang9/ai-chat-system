import { redisClient } from "../config/redis.js";

const TOKEN_LIMIT = Number(process.env.TOKEN_LIMIT) || 10000;
const WINDOW_SECONDS = Number(process.env.TOKEN_WINDOW_SECONDS) || 3600;

export const tokenRateLimiter = async (req, res, next) => {
  try {
    const key = `tokens:${req.userId}`;
    const usedTokens = Number(await redisClient.get(key)) || 0;

    if (usedTokens >= TOKEN_LIMIT) {
      const ttl = await redisClient.ttl(key);
      return res.status(429).json({
        success: false,
        message: `Token limit reached (${TOKEN_LIMIT} tokens/hour). Try again in ${ttl} seconds.`,
      });
    }

    req.remainingTokens = TOKEN_LIMIT - usedTokens;
    next();
  } catch (error) {
    console.error("Rate limiter error:", error);
    next(); // Fail-open so Redis hiccup doesn't block chat
  }
};

export const recordTokenUsage = async (userId, tokens) => {
  if (!tokens || tokens <= 0) return;

  const key = `tokens:${userId}`;
  const current = await redisClient.incrBy(key, tokens);

  // Set expiry only when the key is created for the first time in this window
  if (current === tokens) {
    await redisClient.expire(key, WINDOW_SECONDS);
  }
};