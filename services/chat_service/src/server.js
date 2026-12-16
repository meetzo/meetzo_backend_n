import "dotenv/config";
import http from "node:http";
import { Server } from "socket.io";

import app from "./app.js";

// ==========================================
// SERVER CONFIGURATION
// ==========================================

const PORT = Number(process.env.PORT || 5002);
const HOST = process.env.HOST || "0.0.0.0";
const NODE_ENV = process.env.NODE_ENV || "development";

// ==========================================
// CREATE HTTP SERVER
// ==========================================

const server = http.createServer(app);

// ==========================================
// SOCKET.IO CONFIGURATION
// ==========================================

const io = new Server(server, {
  cors: {
    origin: process.env.CORS_ORIGIN
      ? process.env.CORS_ORIGIN.split(",").map((origin) => origin.trim())
      : false,
    methods: ["GET", "POST"],
    credentials: true,
  },

  transports: ["websocket", "polling"],

  pingInterval: 25000,
  pingTimeout: 20000,

  maxHttpBufferSize: 100_000,
});

// ==========================================
// SOCKET CONNECTION
// ==========================================

io.on("connection", (socket) => {
  console.log(`[SOCKET] Connected: ${socket.id}`);

  socket.emit("connection:success", {
    success: true,
    message: "Connected to MeetZo Chat Service",
    socketId: socket.id,
    timestamp: new Date().toISOString(),
  });

  // Temporary event for connection testing
  socket.on("chat:ping", (callback) => {
    if (typeof callback === "function") {
      callback({
        success: true,
        message: "pong",
        timestamp: new Date().toISOString(),
      });
    }
  });

  socket.on("disconnect", (reason) => {
    console.log(
      `[SOCKET] Disconnected: ${socket.id} | Reason: ${reason}`
    );
  });

  socket.on("error", (error) => {
    console.error("[SOCKET ERROR]", error);
  });
});

// ==========================================
// START SERVER
// ==========================================

server.listen(PORT, HOST, () => {
  console.log("==========================================");
  console.log(" MeetZo Chat Service Started");
  console.log(` Environment : ${NODE_ENV}`);
  console.log(` Host        : ${HOST}`);
  console.log(` Port        : ${PORT}`);
  console.log(" HTTP        : Active");
  console.log(" Socket.IO   : Active");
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

  console.log(`[SHUTDOWN] ${signal} received`);

  const forceShutdown = setTimeout(() => {
    console.error("[SHUTDOWN] Forced shutdown");
    process.exit(1);
  }, 10000);

  forceShutdown.unref();

  // Socket.IO closes its attached HTTP server as well.
  io.close(() => {
    clearTimeout(forceShutdown);
    console.log("[SHUTDOWN] Socket.IO and HTTP server closed");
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