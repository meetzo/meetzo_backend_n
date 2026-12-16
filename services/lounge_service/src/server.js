import "dotenv/config";
import http from "node:http";
import { Server } from "socket.io";

import app from "./app.js";

// ==========================================
// SERVER CONFIGURATION
// ==========================================

const PORT = Number(process.env.PORT || 5003);
const HOST = process.env.HOST || "0.0.0.0";
const NODE_ENV = process.env.NODE_ENV || "development";

const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN
      .split(",")
      .map((origin) => origin.trim())
      .filter(Boolean)
  : [];

// ==========================================
// CREATE HTTP SERVER
// ==========================================

const server = http.createServer(app);

// ==========================================
// SOCKET.IO CONFIGURATION
// ==========================================

const io = new Server(server, {
  path: "/lounge/socket.io",

  cors: {
    origin: allowedOrigins,
    methods: ["GET", "POST"],
    credentials: true,
  },

  transports: ["websocket", "polling"],

  pingInterval: Number(
    process.env.SOCKET_PING_INTERVAL || 25000
  ),

  pingTimeout: Number(
    process.env.SOCKET_PING_TIMEOUT || 20000
  ),

  maxHttpBufferSize: Number(
    process.env.SOCKET_MAX_BUFFER_SIZE || 100000
  ),
});

// ==========================================
// SOCKET CONNECTION
// ==========================================

io.on("connection", (socket) => {
  console.log(`[LOUNGE SOCKET] Connected: ${socket.id}`);

  socket.emit("connection:success", {
    success: true,
    service: "meetzo-lounge-service",
    message: "Connected to MeetZo Lounge Service",
    socketId: socket.id,
    timestamp: new Date().toISOString(),
  });

  // Temporary event for connection testing
  socket.on("lounge:ping", (callback) => {
    if (typeof callback === "function") {
      callback({
        success: true,
        message: "pong",
        timestamp: new Date().toISOString(),
      });
    }
  });

  // Disconnect event
  socket.on("disconnect", (reason) => {
    console.log(
      `[LOUNGE SOCKET] Disconnected: ${socket.id} | Reason: ${reason}`
    );
  });

  // Socket error
  socket.on("error", (error) => {
    console.error("[LOUNGE SOCKET ERROR]", error);
  });
});

// ==========================================
// START SERVER
// ==========================================

server.listen(PORT, HOST, () => {
  console.log("==========================================");
  console.log(" MeetZo Lounge Service Started");
  console.log(` Environment : ${NODE_ENV}`);
  console.log(` Host        : ${HOST}`);
  console.log(` Port        : ${PORT}`);
  console.log(" HTTP        : Active");
  console.log(" Socket.IO   : Active");
  console.log(" Socket Path : /lounge/socket.io");
  console.log("==========================================");
});

server.on("error", (error) => {
  console.error("[SERVER ERROR]", error);
  process.exit(1);
});

// ==========================================
// GRACEFUL SHUTDOWN
// ==========================================

let isShuttingDown = false;

const gracefulShutdown = (signal) => {
  if (isShuttingDown) return;

  isShuttingDown = true;
  app.locals.isShuttingDown = true;

  console.log(`[SHUTDOWN] ${signal} received`);

  const forceShutdown = setTimeout(() => {
    console.error("[SHUTDOWN] Forced shutdown");
    process.exit(1);
  }, 10000);

  forceShutdown.unref();

  io.close(() => {
    clearTimeout(forceShutdown);

    console.log(
      "[SHUTDOWN] Socket.IO and HTTP server closed"
    );

    process.exit(0);
  });
};

process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));

process.on("SIGINT", () => gracefulShutdown("SIGINT"));

// ==========================================
// PROCESS ERROR HANDLING
// ==========================================

process.on("uncaughtException", (error) => {
  console.error("[UNCAUGHT EXCEPTION]", error);
  process.exit(1);
});

process.on("unhandledRejection", (reason) => {
  console.error("[UNHANDLED REJECTION]", reason);
  process.exit(1);
});