import "dotenv/config";
import http from "node:http";

import app from "./app.js";

import { chatProxy, loungeProxy } from "./routes/proxy.routes.js";

const PORT = Number(process.env.PORT) || 5000;

const server = http.createServer(app);

// WebSocket forwarding
server.on("upgrade", (req, socket, head) => {
  socket.on("error", () => socket.destroy());

  const pathname = req.url.split("?")[0];

  if (pathname === "/ws/chat" || pathname.startsWith("/ws/chat/")) {
    return chatProxy.upgrade(req, socket, head);
  }

  if (pathname === "/ws/lounge" || pathname.startsWith("/ws/lounge/")) {
    return loungeProxy.upgrade(req, socket, head);
  }

  socket.destroy();
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("==============================");
  console.log("MeetZo API Gateway Started");
  console.log(`PORT: ${PORT}`);
  console.log(`ENV: ${process.env.NODE_ENV}`);
  console.log("==============================");
});

server.on("error", (error) => {
  console.error("Gateway server error:", error.message);
  process.exit(1);
});

// Graceful shutdown
const shutdown = (signal) => {
  console.log(`${signal} received. Shutting down...`);

  const timeout = setTimeout(() => {
    process.exit(1);
  }, 10000);

  timeout.unref();

  server.close((error) => {
    clearTimeout(timeout);
    process.exit(error ? 1 : 0);
  });
};

process.once("SIGTERM", () => shutdown("SIGTERM"));
process.once("SIGINT", () => shutdown("SIGINT"));
