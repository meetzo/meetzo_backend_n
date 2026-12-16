import "dotenv/config";
import http from "node:http";
import mongoose from "mongoose";

import app from "./app.js";
import { connectDB } from "./infrastructure/database/mongodb.js";
import {connectRedis,disconnectRedis,} from "./infrastructure/redis/connection.js";
import {connectRabbitMQ,closeRabbitMQ} from "./infrastructure/rabbitmq/connection.js";

const PORT = Number(process.env.PORT || 5001);
const HOST = process.env.HOST || "0.0.0.0";
const NODE_ENV = process.env.NODE_ENV || "development";

const server = http.createServer(app);

let isShuttingDown = false;

// Server configuration
server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;
server.requestTimeout = 30000;

// Start server
const startServer = async () => {
  try {
   await connectDB();
    await connectRedis();
    await connectRabbitMQ();

// Existing HTTP server startup

    if (isShuttingDown) return;

    server.listen(PORT, HOST, () => {
      console.log("================================");
      console.log("MeetZo User Service Started");
      console.log(`Environment : ${NODE_ENV}`);
      console.log(`Port        : ${PORT}`);
      console.log(`Host        : ${HOST}`);
      console.log(`Process ID  : ${process.pid}`);
      console.log("================================");
    });
  } catch (error) {
    console.error("[STARTUP_ERROR]", error.message);
    process.exit(1);
  }
};

// Graceful shutdown
const gracefulShutdown = async (signal, exitCode = 0) => {
  if (isShuttingDown) return;

  isShuttingDown = true;
  await disconnectRedis();
  await closeRabbitMQ();

  console.log(`[${signal}] Shutting down User Service...`);

  const forceShutdown = setTimeout(() => {
    console.error("Graceful shutdown timed out");
    process.exit(1);
  }, 10000);

  forceShutdown.unref();

  try {
    if (server.listening) {
      await new Promise((resolve, reject) => {
        server.close((error) => {
          if (error) return reject(error);
          resolve();
        });

        server.closeIdleConnections();
      });
    }

    await mongoose.disconnect();

    clearTimeout(forceShutdown);

    console.log("MongoDB disconnected");
    console.log("User Service stopped successfully");

    process.exit(exitCode);
  } catch (error) {
    console.error("[SHUTDOWN_ERROR]", error.message);
    process.exit(1);
  }
};

// Docker and operating system signals
process.once("SIGTERM", () => gracefulShutdown("SIGTERM"));

process.once("SIGINT", () => gracefulShutdown("SIGINT"));

// Unhandled promise rejection
process.on("unhandledRejection", (error) => {
  console.error("[UNHANDLED_REJECTION]", error);

  gracefulShutdown("UNHANDLED_REJECTION", 1);
});

// Uncaught exception
process.on("uncaughtException", (error) => {
  console.error("[UNCAUGHT_EXCEPTION]", error);

  process.exit(1);
});

// HTTP server errors
server.on("error", (error) => {
  console.error("[HTTP_SERVER_ERROR]", error.message);

  gracefulShutdown("HTTP_SERVER_ERROR", 1);
});

startServer();