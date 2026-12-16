import express from "express";
import helmet from "helmet";
import compression from "compression";
import mongoose from "mongoose";

import {
  isRedisReady,
} from "./infrastructure/redis/connection.js";

import authRoutes from "./modules/auth/routes/auth.routes.js";

const app = express();

// ============================================
// Application Configuration
// ============================================

app.disable("x-powered-by");

// ============================================
// Global Middleware
// ============================================

app.use(helmet());

app.use(compression());

app.use(express.json({ limit: "1mb" }));

app.use(
  express.urlencoded({
    extended: true,
    limit: "1mb",
  })
);

// ============================================
// Request Logger
// ============================================

app.use((req, res, next) => {
  console.log(
    `[User Service] ${req.method} ${req.path}`
  );

  next();
});

// ============================================
// Root Endpoint
// ============================================

app.get("/", (req, res) => {
  return res.status(200).json({
    success: true,
    service: "user_service",
    message: "MeetZo User Service is running",
  });
});

// ============================================
// Liveness Check
// ============================================

app.get("/health", (req, res) => {
  return res.status(200).json({
    success: true,
    service: "user_service",
    status: "healthy",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// ============================================
// Readiness Check
// ============================================

app.get("/ready", (req, res) => {
  const mongodbReady =
    mongoose.connection.readyState === 1;

  const redisReady = isRedisReady();

  const isReady = mongodbReady && redisReady;

  return res.status(isReady ? 200 : 503).json({
    success: isReady,
    service: "user_service",

    status: isReady ? "ready" : "not_ready",

    dependencies: {
      mongodb: mongodbReady
        ? "connected"
        : "disconnected",

      redis: redisReady
        ? "connected"
        : "disconnected",
    },

    timestamp: new Date().toISOString(),
  });
});

// ============================================
// API Gateway Connectivity Test
// ============================================

app.get("/api/v1/users/health", (req, res) => {
  return res.status(200).json({
    success: true,
    service: "user_service",
    message: "API Gateway connected successfully",
  });
});

// ============================================
// Module Routes
// ============================================

app.use("/api/v1/auth", authRoutes);

// Register these after implementation

// app.use("/api/v1/users", userRoutes);
// app.use("/api/v1/profile", profileRoutes);
// app.use("/api/v1/discovery", discoveryRoutes);
// app.use("/api/v1/likes", likeRoutes);
// app.use("/api/v1/matches", matchRoutes);

// ============================================
// Route Not Found
// ============================================

app.use((req, res) => {
  return res.status(404).json({
    success: false,
    service: "user_service",
    message: "Route not found",
  });
});

// ============================================
// Global Error Handler
// ============================================

app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  const status = err.statusCode || err.status;

  const statusCode =
    Number.isInteger(status) &&
    status >= 400 &&
    status <= 599
      ? status
      : 500;

  console.error("[USER_SERVICE_ERROR]", err.message);

  return res.status(statusCode).json({
    success: false,
    service: "user_service",

    message:
      statusCode >= 500
        ? "Internal server error"
        : err.message,
  });
});

export default app;