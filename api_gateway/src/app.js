import express from "express";
import cors from "cors";
import helmet from "helmet";

import {
  globalRateLimiter,
  authRateLimiter,
} from "./middleware/rateLimit.middleware.js";

import {
  notFoundHandler,
  errorHandler,
} from "./middleware/error.middleware.js";

import {
  userProxy,
  chatProxy,
  loungeProxy,
  notificationProxy,
} from "./routes/proxy.routes.js";

const app = express();

app.disable("x-powered-by");

// Enable only behind the configured trusted Nginx proxy
if (process.env.TRUST_PROXY === "true") {
  app.set("trust proxy", 1);
}

// Security
app.use(helmet());

// CORS
app.use((req, res, next) => {
  const start = Date.now();

  console.log(`[Gateway Request] ${req.method} ${req.path}`);

  res.on("finish", () => {
    console.log(
      `[Gateway Response] ${req.method} ${req.path}` +
        ` | Status: ${res.statusCode}` +
        ` | Duration: ${Date.now() - start}ms`,
    );
  });

  res.on("close", () => {
    if (!res.writableFinished) {
      console.error(
        `[Gateway Connection Closed] ${req.method} ${req.path}` +
          ` | Duration: ${Date.now() - start}ms`,
      );
    }
  });

  next();
});

// Health check
app.get("/health", (req, res) => {
  return res.status(200).json({
    success: true,
    service: "api_gateway",
    status: "healthy",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// Rate limiting
app.use(globalRateLimiter);

app.use("/api/v1/auth", authRateLimiter);
app.use("/api/v1/users", authRateLimiter);

// Proxy routing
app.use(userProxy);
app.use(chatProxy);
app.use(loungeProxy);
app.use(notificationProxy);

// Error handling
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
