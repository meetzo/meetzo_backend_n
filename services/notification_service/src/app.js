import express from "express";
import helmet from "helmet";
import compression from "compression";
import {
  isRabbitMQConnected,
} from "./infrastructure/rabbitmq/connection.js";

const app = express();

app.disable("x-powered-by");

// Security
app.use(helmet());

// Compression
app.use(compression());

// Body parser
app.use(express.json({ limit: "1mb" }));

app.use(
  express.urlencoded({
    extended: true,
    limit: "1mb",
  }),
);

// Root
app.get("/ready", (req, res) => {
  const connected = isRabbitMQConnected();
  const isReady = app.locals.isReady === true && connected;

  res.status(isReady ? 200 : 503).json({
    success: isReady,
    service: "notification_service",
    status: isReady ? "ready" : "not_ready",
    rabbitmq: connected ? "connected" : "disconnected",
  });
});

// Liveness check
app.get("/health", (req, res) => {
  res.status(200).json({
    success: true,
    service: "notification_service",
    status: "healthy",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// Readiness check
app.get("/ready", (req, res) => {
  res.status(200).json({
    success: true,
    service: "notification_service",
    status: "ready",
  });
});

// Gateway connectivity test
app.get("/api/v1/notifications/health", (req, res) => {
  res.status(200).json({
    success: true,
    service: "notification_service",
    status: "healthy",
  });
});

// Future routes
// app.use("/api/v1/notifications", notificationRoutes);

// Not found handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "Route not found",
  });
});

// Global error handler
app.use((err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  console.error("[Notification Service]", err.message);

  const code = err.statusCode || err.status;

  const statusCode =
    Number.isInteger(code) && code >= 400 && code <= 599 ? code : 500;

  res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 ? "Internal server error" : err.message,
  });
});

export default app;
