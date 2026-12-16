import nodemailer from "nodemailer";

let transporter = null;

export const initializeEmailService = async () => {
  const requiredVariables = [
    "SMTP_HOST",
    "SMTP_USER",
    "SMTP_PASS",
    "EMAIL_FROM",
  ];

  for (const variable of requiredVariables) {
    if (!process.env[variable]) {
      throw new Error(`${variable} is missing`);
    }
  }

  const port = Number(process.env.SMTP_PORT || 587);

  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: process.env.SMTP_SECURE === "true",

    requireTLS: port === 587,

    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },

    pool: true,
    maxConnections: 5,
    maxMessages: 100,

    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 30000,

    disableFileAccess: true,
    disableUrlAccess: true,
  });

  await transporter.verify();

  console.log("[Email Service] SMTP connected");
};

export const sendEmail = async ({
  to,
  subject,
  text,
  html,
  messageId,
}) => {
  if (!transporter) {
    throw new Error("Email service is not initialized");
  }

  const info = await transporter.sendMail({
    from: process.env.EMAIL_FROM,
    to,
    subject,
    text,
    html,
  });

  if (!info.accepted?.length || info.rejected?.length) {
    throw new Error("Email recipient rejected");
  }

  console.log(`[Email Service] Accepted: ${messageId}`);

  return {
    success: true,
    providerMessageId: info.messageId,
  };
};

export const closeEmailService = () => {
  if (transporter) {
    transporter.close();
    transporter = null;
  }
};