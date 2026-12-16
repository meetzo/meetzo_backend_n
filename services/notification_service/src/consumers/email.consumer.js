import { getChannel } from "../infrastructure/rabbitmq/connection.js";
import { QUEUES } from "../infrastructure/rabbitmq/topology.js";
import { sendEmail } from "../modules/email/email.service.js";

const consumerTags = [];
const inFlight = new Set();

export const startEmailConsumers = async () => {
  const channel = getChannel();

  const queues = [
    QUEUES.EMAIL_OTP,
    QUEUES.EMAIL_TRANSACTIONAL,
  ];

  // Limit unacknowledged messages per consumer.
  await channel.prefetch(5);

  for (const queue of queues) {
    const { consumerTag } = await channel.consume(
      queue,
      (message) => {
        if (!message) {
          console.error("[Email Consumer] Consumer cancelled");
          process.exit(1);
        }

        const task = processMessage(channel, message);

        inFlight.add(task);

        task.then(
          () => inFlight.delete(task),
          () => {
            inFlight.delete(task);
            process.exit(1);
          }
        );
      },
      {
        noAck: false,
      }
    );

    consumerTags.push(consumerTag);

    console.log(`[Email Consumer] Listening: ${queue}`);
  }
};

const processMessage = async (channel, message) => {
  try {
    const payload = JSON.parse(
      message.content.toString()
    );

    if (
      typeof payload.to !== "string" ||
      typeof payload.subject !== "string" ||
      (!payload.text && !payload.html)
    ) {
      throw new Error("Invalid email message");
    }

    // Never send an expired OTP.
    if (payload.type === "otp") {
      const expiry = Date.parse(payload.expiresAt);

      if (!Number.isFinite(expiry) || Date.now() >= expiry) {
        console.warn("[Email Consumer] Expired OTP discarded");

        channel.ack(message);

        return;
      }
    }

    await sendEmail(payload);

    // Acknowledge only after SMTP accepts the email.
    channel.ack(message);

    console.log("[Email Consumer] Message processed");

  } catch (error) {
    console.error(
      "[Email Consumer] Processing failed:",
      error.code || error.name
    );

    // Route failed message to Dead Letter Queue.
    channel.nack(message, false, false);
  }
};

export const stopEmailConsumers = async () => {
  const channel = getChannel();

  await Promise.all(
    consumerTags.map((tag) => channel.cancel(tag))
  );

  consumerTags.length = 0;

  await Promise.allSettled([...inFlight]);

  console.log("[Email Consumer] Consumers stopped");
};