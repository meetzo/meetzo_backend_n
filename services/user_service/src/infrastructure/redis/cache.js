import { getRedisClient, isRedisReady } from "./connection.js";

// Get cached data
export const getCache = async (key) => {
  if (!isRedisReady()) {
    return null;
  }

  try {
    const redis = getRedisClient();

    const data = await redis.get(key);

    return data === null ? null : JSON.parse(data);
  } catch (error) {
    console.error("[Cache] GET error:", error.message);

    return null;
  }
};

// Store data in cache
export const setCache = async (key, data, ttl) => {
  if (!isRedisReady()) {
    return false;
  }

  try {
    const redis = getRedisClient();

    await redis.set(key, JSON.stringify(data), {
      EX: ttl,
    });

    return true;
  } catch (error) {
    console.error("[Cache] SET error:", error.message);

    return false;
  }
};

// Delete cached data
export const deleteCache = async (key) => {
  if (!isRedisReady()) {
    return false;
  }

  try {
    const redis = getRedisClient();

    await redis.del(key);

    return true;
  } catch (error) {
    console.error("[Cache] DELETE error:", error.message);

    return false;
  }
};
