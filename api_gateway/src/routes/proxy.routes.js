import { createProxyMiddleware } from "http-proxy-middleware";

import { SERVICES } from "../config/services.js";

const matchesPath = (pathname, prefix) => {
  return pathname === prefix || pathname.startsWith(`${prefix}/`);
};

const createServiceProxy = (target, paths) => {
  return createProxyMiddleware({
    target,

    changeOrigin: true,

    pathFilter: (pathname) =>
      paths.some((prefix) => matchesPath(pathname, prefix)),

    proxyTimeout: 15000,

    on: {
      error: (err, req, res) => {
        console.error(`[Proxy Error] ${target}:`, err.message);

        if (typeof res.writeHead === "function") {
          if (!res.headersSent) {
            res.writeHead(503, {
              "Content-Type": "application/json",
            });

            res.end(
              JSON.stringify({
                success: false,
                message: "Service temporarily unavailable",
              }),
            );
          } else {
            res.destroy();
          }
        } else {
          res.destroy();
        }
      },
    },
  });
};

export const userProxy = createServiceProxy(SERVICES.USER, [
  "/api/v1/auth",
  "/api/v1/users",
  "/api/v1/profile",
  "/api/v1/discovery",
  "/api/v1/likes",
  "/api/v1/matches",
]);

export const chatProxy = createServiceProxy(SERVICES.CHAT, [
  "/api/v1/chat",
  "/ws/chat",
]);

export const loungeProxy = createServiceProxy(SERVICES.LOUNGE, [
  "/api/v1/lounge",
  "/ws/lounge",
]);

export const notificationProxy = createServiceProxy(SERVICES.NOTIFICATION, [
  "/api/v1/notifications",
]);
