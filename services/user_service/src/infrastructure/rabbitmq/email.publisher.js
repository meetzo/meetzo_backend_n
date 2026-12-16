import { randomUUID } from "node:crypto";

import { getChannel } from "./connection.js";
import { getExchange, ROUTING_KEYS } from "./topology.js";

const channelStates = new WeakMap();

const getPublisherState = (channel) => {
  if (channelStates.has(channel)) {
    return channelStates.get(channel);
  }

  const pending = new Map();

  channel.on("return", (message) => {
    const job = pending.get(message.properties.messageId);

    if (job) {
      job.returned = true;
    }
  });

  channelStates.set(channel, pending);

  return pending;
};

export const publishEmail = async ({
  to,
  subject,
  text,
  html,
  type = "transactional",
  expiresAt,
}) => {
  if (!to || !subject || (!html && !text)) {
    throw new Error("Invalid email payload");
  }

  const channel = getChannel();

  const messageId = randomUUID();

  const routingKey =
    type === "otp"
      ? ROUTING_KEYS.EMAIL_OTP
      : ROUTING_KEYS.EMAIL_TRANSACTIONAL;

  const payload = {
    messageId,
    type,
    to,
    subject,
    text,
    html,
    createdAt: new Date().toISOString(),
    expiresAt:
      type === "otp"
        ? expiresAt || new Date(Date.now() + 300000).toISOString()
        : null,
  };

  const pending = getPublisherState(channel);
  const state = { returned: false };

  pending.set(messageId, state);

  try {
    await new Promise((resolve, reject) => {
      channel.publish(
        getExchange(),
        routingKey,
        Buffer.from(JSON.stringify(payload)),
        {
          persistent: true,
          mandatory: true,
          contentType: "application/json",
          messageId,
          timestamp: Math.floor(Date.now() / 1000),
        },
        (error) => {
          if (error) {
            return reject(error);
          }

          if (state.returned) {
            return reject(new Error("Email message was not routed"));
          }

          resolve();
        }
      );
    });

    console.log(`[Email Publisher] Queued: ${messageId}`);

    return {
      success: true,
      messageId,
      status: "QUEUED",
    };
  } finally {
    pending.delete(messageId);
  }
};