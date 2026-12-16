import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import compression from "compression";

const app = express();

// ==========================================
// APPLICATION CONFIGURATION
// ==========================================

app.disable("x-powered-by");

app.set(
  "trust proxy",
  process.env.TRUST_PROXY === "true" ? 1 : false
);

// ==========================================
// SECURITY MIDDLEWARE
// ==========================================

app.use(helmet());

app.use(
  cors({
    origin: process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN
          .split(",")
          .map((origin) => origin.trim())
      : false,

    credentials: true,

    methods: [
      "GET",
      "POST",
      "PUT",
      "PATCH",
      "DELETE",
      "OPTIONS",
    ],

    allowedHeaders: [
      "Content-Type",
      "Authorization",
    ],
  })
);

// ==========================================
// GENERAL MIDDLEWARE
// ==========================================

app.use(compression());

app.use(express.json({ limit: "1mb" }));

app.use(
  express.urlencoded({
    extended: true,
    limit: "1mb",
  })
);

// ==========================================
// ROOT ROUTE
// ==========================================

app.get("/", (req, res) => {
  return res.status(200).json({
    success: true,
    service: "meetzo-lounge-service",
    message: "Lounge Service is running",
  });
});

// ==========================================
// HEALTH CHECK
// ==========================================

app.get("/health", (req, res) => {
  return res.status(200).json({
    success: true,
    service: "meetzo-lounge-service",
    status: "UP",
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

// ==========================================
// READINESS CHECK
// ==========================================

app.get("/ready", (req, res) => {
  const isReady = !app.locals.isShuttingDown;

  return res.status(isReady ? 200 : 503).json({
    success: isReady,
    service: "meetzo-lounge-service",
    status: isReady ? "READY" : "NOT_READY",
    mode: "standalone",
    timestamp: new Date().toISOString(),
  });
});

// ==========================================
// LOUNGE API ROUTES
// ==========================================

// Lounge routes will be registered here.

// ==========================================
// 404 HANDLER
// ==========================================

app.use((req, res) => {
  return res.status(404).json({
    success: false,
    message: "Route not found",
    path: req.originalUrl,
  });
});

// ==========================================
// GLOBAL ERROR HANDLER
// ==========================================

app.use((err, req, res, next) => {
  console.error("[LOUNGE SERVICE ERROR]", err);

  if (res.headersSent) {
    return next(err);
  }

  const statusCode = err.statusCode || err.status || 500;

  return res.status(statusCode).json({
    success: false,
    message:
      statusCode >= 500
        ? "Internal server error"
        : err.message,
  });
});

export default app;