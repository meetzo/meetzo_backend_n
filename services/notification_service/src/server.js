import "dotenv/config";
import http from "node:http";

import app from "./app.js";

import {
  connectRabbitMQ,
  closeRabbitMQ,
} from "./infrastructure/rabbitmq/connection.js";

import {
  setupTopology,
} from "./infrastructure/rabbitmq/topology.js";

import {
  startEmailConsumers,
  stopEmailConsumers,
} from "./consumers/email.consumer.js";

import {
  initializeEmailService,
  closeEmailService,
} from "./modules/email/email.service.js";

const PORT = Number(process.env.PORT || 5004);
const HOST = process.env.HOST || "0.0.0.0";
const NODE_ENV = process.env.NODE_ENV || "development";

const server = http.createServer(app);

server.keepAliveTimeout = 65000;
server.headersTimeout = 66000;
server.requestTimeout = 30000;

let isShuttingDown = false;

app.locals.isReady = false;

// Start server
const startServer = async () => {
  try {
    // Initialize RabbitMQ
    const channel = await connectRabbitMQ();

    // Initialize exchanges and queues
    await setupTopology(channel);

    // Initialize SMTP
    await initializeEmailService();

    // Start email consumers
    await startEmailConsumers();

    if (isShuttingDown) return;

    app.locals.isReady = true;

    server.listen(PORT, HOST, () => {
      console.log("==============================");
      console.log("Notification Service Running");
      console.log(`PORT: ${PORT}`);
      console.log(`HOST: ${HOST}`);
      console.log(`ENV: ${NODE_ENV}`);
      console.log("RabbitMQ: Connected");
      console.log("Email Consumers: Active");
      console.log("==============================");
    });

  } catch (error) {
    console.error("[Startup Error]", error.message);
    await gracefulShutdown("startupError", 1);
  }
};

// Graceful shutdown
const gracefulShutdown = async (signal, exitCode = 0) => {
  if (isShuttingDown) return;

  isShuttingDown = true;
  app.locals.isReady = false;

  console.log(`[Shutdown] Received ${signal}`);

  const forceExit = setTimeout(() => {
    console.error("[Shutdown] Force exit");
    process.exit(1);
  }, 45000);

  forceExit.unref();

  try {
    await new Promise((resolve) => {
      if (!server.listening) {
        return resolve();
      }

      server.close(resolve);
      server.closeIdleConnections?.();
    });

    // Stop accepting messages and finish active jobs.
    try {
      await stopEmailConsumers();
    } catch (error) {
      console.error("[Consumer Shutdown]", error.message);
    }

    closeEmailService();

    // Close broker connection.
    await closeRabbitMQ();

    console.log("[Shutdown] Completed");

    clearTimeout(forceExit);

    process.exit(exitCode);

  } catch (error) {
    console.error("[Shutdown Error]", error.message);
    process.exit(1);
  }
};

process.on("SIGTERM", () => {
  gracefulShutdown("SIGTERM");
});

process.on("SIGINT", () => {
  gracefulShutdown("SIGINT");
});

process.on("unhandledRejection", (error) => {
  console.error("[Unhandled Rejection]", error);
  gracefulShutdown("unhandledRejection", 1);
});

process.on("uncaughtException", (error) => {
  console.error("[Uncaught Exception]", error);
  process.exit(1);
});

server.on("error", (error) => {
  console.error("[Server Error]", error.message);
  gracefulShutdown("serverError", 1);
});

startServer();