import amqp from "amqplib";

let connection = null;
let channel = null;
let closing = false;

export const connectRabbitMQ = async () => {
  if (connection && channel) {
    return channel;
  }

  const url = process.env.RABBITMQ_URL;

  if (!url) {
    throw new Error("RABBITMQ_URL is missing");
  }

  closing = false;

  connection = await amqp.connect(url, {
    timeout: 10000,
  });

  connection.on("error", (error) => {
    console.error("[RabbitMQ] Connection error:", error.message);
  });

  connection.on("close", () => {
    connection = null;
    channel = null;

    console.warn("[RabbitMQ] Connection closed");

    if (!closing) {
      // Let Docker restart the service.
      process.exit(1);
    }
  });

  channel = await connection.createConfirmChannel();

  channel.on("error", (error) => {
    console.error("[RabbitMQ] Channel error:", error.message);
  });

  channel.on("close", () => {
    channel = null;

    if (!closing) {
      process.exit(1);
    }
  });

  console.log("[RabbitMQ] Connected successfully");

  return channel;
};

export const getChannel = () => {
  if (!channel) {
    throw new Error("RabbitMQ channel is unavailable");
  }

  return channel;
};

export const isRabbitMQConnected = () => {
  return Boolean(connection && channel && !closing);
};

export const closeRabbitMQ = async () => {
  closing = true;

  try {
    if (channel) {
      await channel.close();
    }
  } finally {
    try {
      if (connection) {
        await connection.close();
      }
    } finally {
      connection = null;
      channel = null;
    }
  }

  console.log("[RabbitMQ] Closed successfully");
};