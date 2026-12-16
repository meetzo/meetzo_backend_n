export const QUEUES = Object.freeze({
  EMAIL_OTP: "meetzo.email.otp",
  EMAIL_TRANSACTIONAL: "meetzo.email.transactional",
  EMAIL_DLQ: "meetzo.email.dlq",
});

export const ROUTING_KEYS = Object.freeze({
  EMAIL_OTP: "email.otp",
  EMAIL_TRANSACTIONAL: "email.transactional",
});

export const getExchange = () =>
  process.env.RABBITMQ_EXCHANGE || "meetzo.notifications";

export const setupTopology = async (channel) => {
  const exchange = getExchange();
  const deadLetterExchange = `${exchange}.dlx`;

  // Main exchange
  await channel.assertExchange(exchange, "topic", {
    durable: true,
  });

  // Dead letter exchange
  await channel.assertExchange(deadLetterExchange, "direct", {
    durable: true,
  });

  // Failed email queue
  await channel.assertQueue(QUEUES.EMAIL_DLQ, {
    durable: true,
    arguments: {
      "x-message-ttl": 86400000,
    },
  });

  await channel.bindQueue(
    QUEUES.EMAIL_DLQ,
    deadLetterExchange,
    "email.failed"
  );

  // OTP queue
  await channel.assertQueue(QUEUES.EMAIL_OTP, {
    durable: true,
    arguments: {
      "x-message-ttl": 300000,
      "x-dead-letter-exchange": deadLetterExchange,
      "x-dead-letter-routing-key": "email.failed",
    },
  });

  // Transactional email queue
  await channel.assertQueue(QUEUES.EMAIL_TRANSACTIONAL, {
    durable: true,
    arguments: {
      "x-dead-letter-exchange": deadLetterExchange,
      "x-dead-letter-routing-key": "email.failed",
    },
  });

  // Bind queues to routing keys
  await channel.bindQueue(
    QUEUES.EMAIL_OTP,
    exchange,
    ROUTING_KEYS.EMAIL_OTP
  );

  await channel.bindQueue(
    QUEUES.EMAIL_TRANSACTIONAL,
    exchange,
    ROUTING_KEYS.EMAIL_TRANSACTIONAL
  );

  console.log("[RabbitMQ] Topology initialized");
};