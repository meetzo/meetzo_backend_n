import { createClient } from "redis";

let redisClient = null;
let connectionPromise = null;

export const connectRedis = async () => {
  if (redisClient?.isReady) {
    return redisClient;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  if (redisClient?.isOpen) {
    throw new Error("Redis is reconnecting");
  }

  if (!process.env.REDIS_URL) {
    throw new Error("REDIS_URL is missing");
  }

  redisClient = createClient({
    url: process.env.REDIS_URL,

    disableOfflineQueue: true,

    socket: {
      connectTimeout: Number(process.env.REDIS_CONNECT_TIMEOUT || 10000),

      reconnectStrategy: (retries) => {
        const maxRetries = Number(process.env.REDIS_MAX_RETRIES || 10);

        if (retries >= maxRetries) {
          return new Error("Redis maximum reconnection attempts reached");
        }

        const delay = Math.min(2 ** retries * 100, 5000);

        const jitter = Math.floor(Math.random() * 100);

        return delay + jitter;
      },
    },
  });

  redisClient.on("connect", () => {
    console.log("[Redis] Connecting...");
  });

  redisClient.on("ready", () => {
    console.log("[Redis] Connected successfully");
  });

  redisClient.on("error", (error) => {
    console.error("[Redis] Error:", error.message);
  });

  redisClient.on("reconnecting", () => {
    console.warn("[Redis] Reconnecting...");
  });

  redisClient.on("end", () => {
    console.log("[Redis] Connection closed");
  });

  connectionPromise = redisClient
    .connect()
    .then(() => redisClient)
    .catch((error) => {
      if (redisClient?.isOpen) {
        redisClient.destroy();
      }

      redisClient = null;
      throw error;
    })
    .finally(() => {
      connectionPromise = null;
    });

  return connectionPromise;
};

export const getRedisClient = () => {
  if (!redisClient?.isReady) {
    const error = new Error("Redis service unavailable");
    error.statusCode = 503;
    throw error;
  }

  return redisClient;
};

export const isRedisReady = () => {
  return redisClient?.isReady === true;
};

export const disconnectRedis = async () => {
  if (redisClient?.isOpen) {
    if (redisClient.isReady) {
      await redisClient.close();
    } else {
      redisClient.destroy();
    }
  }

  redisClient = null;

  console.log("[Redis] Disconnected successfully");
};

export const getRedisKey = (...parts) => {
  const prefix = process.env.REDIS_KEY_PREFIX || "meetzo:dev:";

  return `${prefix}${parts.join(":")}`;
};
