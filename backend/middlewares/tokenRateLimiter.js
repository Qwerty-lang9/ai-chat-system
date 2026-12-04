import crypto from "crypto";
import { redisClient } from "../config/redis.js";

const TOKEN_LIMIT = Number(process.env.TOKEN_LIMIT) || 10000;
const WINDOW_SECONDS = Number(process.env.TOKEN_WINDOW_SECONDS) || 3600;
const WINDOW_MS = WINDOW_SECONDS * 1000;

export const getSlidingWindowUsage = async (userId) => {
  const key = `tokens:sw:${userId}`;
  const now = Date.now();
  const windowStart = now - WINDOW_MS;

  await redisClient.zRemRangeByScore(key, 0, windowStart);
  const entries = await redisClient.zRangeWithScores(key, 0, -1);

  let usedTokens = 0;
  for (const entry of entries) {
    usedTokens += Number(entry.value.split(":")[1]) || 0;
  }

  return { usedTokens, entries, now };
};

export const tokenRateLimiter = async (req, res, next) => {
  try {
    const { usedTokens, entries, now } = await getSlidingWindowUsage(req.userId);

    if (usedTokens >= TOKEN_LIMIT) {
      let freedTokens = 0;
      let retryAfterSeconds = WINDOW_SECONDS;

      for (const entry of entries) {
        freedTokens += Number(entry.value.split(":")[1]) || 0;
        if (usedTokens - freedTokens < TOKEN_LIMIT) {
          retryAfterSeconds = Math.max(
            1,
            Math.ceil((entry.score + WINDOW_MS - now) / 1000)
          );
          break;
        }
      }

      res.set("Retry-After", String(retryAfterSeconds));
      return res.status(429).json({
        success: false,
        retryAfter: retryAfterSeconds,
        message: `Token limit reached (${TOKEN_LIMIT} tokens/hour). Try again in ${retryAfterSeconds} seconds.`,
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

  try {
    const key = `tokens:sw:${userId}`;
    const now = Date.now();
    const member = `${now}:${tokens}:${crypto.randomUUID()}`;

    await redisClient.zAdd(key, { score: now, value: member });
    await redisClient.zRemRangeByScore(key, 0, now - WINDOW_MS);
    await redisClient.expire(key, WINDOW_SECONDS);
  } catch (error) {
    console.error("Record token usage error:", error);
  }
};