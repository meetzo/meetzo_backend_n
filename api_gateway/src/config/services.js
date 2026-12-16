export const SERVICES = Object.freeze({
  USER: process.env.USER_SERVICE_URL || "http://127.0.0.1:5001",
  CHAT: process.env.CHAT_SERVICE_URL || "http://127.0.0.1:5002",
  LOUNGE: process.env.LOUNGE_SERVICE_URL || "http://127.0.0.1:5003",
  NOTIFICATION: process.env.NOTIFICATION_SERVICE_URL || "http://127.0.0.1:5004",
});
