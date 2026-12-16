import { randomInt, createHmac } from "node:crypto";

import {
  getRedisClient,
  getRedisKey,
} from "../../../infrastructure/redis/connection.js";

import { publishEmail } from "../../../infrastructure/rabbitmq/email.publisher.js";

const OTP_TTL = Number(process.env.OTP_EXPIRY_SECONDS || 300);

const MAX_ATTEMPTS = Number(process.env.OTP_MAX_ATTEMPTS || 5);

const RESEND_COOLDOWN = Number(process.env.OTP_RESEND_COOLDOWN || 60);

const MAX_REQUESTS = Number(process.env.OTP_MAX_REQUESTS_PER_HOUR || 5);

const createError = (message, statusCode) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
};

// Generate secure six-digit OTP
const generateOTP = () => {
  return randomInt(0, 1000000).toString().padStart(6, "0");
};

// Generate HMAC digest
const createDigest = (value) => {
  if (!process.env.OTP_SECRET) {
    throw new Error("OTP_SECRET is missing");
  }

  return createHmac("sha256", process.env.OTP_SECRET)
    .update(value)
    .digest("hex");
};

const getKeys = (email) => {
  const emailHash = createDigest(`email:${email}`);

  const prefix = getRedisKey("auth", `{${emailHash}}`);

  return {
    otp: `${prefix}:otp`,
    cooldown: `${prefix}:cooldown`,
    requests: `${prefix}:requests`,
  };
};

// Atomically check request limits and store OTP
const STORE_OTP_SCRIPT = `
  if redis.call("EXISTS", KEYS[2]) == 1 then
    return -1
  end

  local requests = tonumber(
    redis.call("GET", KEYS[3]) or "0"
  )

  if requests >= tonumber(ARGV[4]) then
    return -2
  end

  local count = redis.call("INCR", KEYS[3])

  if count == 1 then
    redis.call("EXPIRE", KEYS[3], 3600)
  end

  redis.call("DEL", KEYS[1])

  redis.call(
    "HSET", KEYS[1],
    "hash", ARGV[1],
    "attempts", 0
  )

  redis.call("EXPIRE", KEYS[1], tonumber(ARGV[2]))

  redis.call(
    "SET", KEYS[2], "1",
    "EX", tonumber(ARGV[3])
  )

  return 1
`;

// Atomically verify and consume OTP
const VERIFY_OTP_SCRIPT = `
  if redis.call("EXISTS", KEYS[1]) == 0 then
    return -1
  end

  local storedHash = redis.call(
    "HGET", KEYS[1], "hash"
  )

  if storedHash == ARGV[1] then
    redis.call("DEL", KEYS[1])
    return 1
  end

  local attempts = redis.call(
    "HINCRBY", KEYS[1], "attempts", 1
  )

  if attempts >= tonumber(ARGV[2]) then
    redis.call("DEL", KEYS[1])
    return -2
  end

  return 0
`;

// Send OTP
export const sendOTP = async (email) => {
  email = email.trim().toLowerCase();

  const redis = getRedisClient();

  const keys = getKeys(email);

  const otp = generateOTP();

  const otpHash = createDigest(`otp:${email}:${otp}`);

  const expiresAt = new Date(Date.now() + OTP_TTL * 1000).toISOString();

  const result = await redis.eval(STORE_OTP_SCRIPT, {
    keys: [keys.otp, keys.cooldown, keys.requests],

    arguments: [
      otpHash,
      String(OTP_TTL),
      String(RESEND_COOLDOWN),
      String(MAX_REQUESTS),
    ],
  });

  if (result === -1) {
    throw createError("Please wait before requesting another OTP", 429);
  }

  if (result === -2) {
    throw createError("OTP request limit exceeded. Try again later.", 429);
  }

  try {
    await publishEmail({
      to: email,
      subject: "Your MeetZo Verification Code",
      type: "otp",
      expiresAt,

      html: `
        <div style="font-family:Arial;padding:24px;">
          <h2>MeetZo Verification</h2>

          <p>Your verification code is:</p>

          <h1 style="letter-spacing:8px;">
            ${otp}
          </h1>

          <p>This code is valid for 5 minutes.</p>

          <p>Do not share this code with anyone.</p>

          <p>If you did not request this code,
          please ignore this email.</p>

          <p>Team MeetZo</p>
        </div>
      `,
    });
  } catch {
    throw createError(
      "Unable to confirm OTP delivery request. Please try again shortly.",
      503,
    );
  }

  return {
    expiresIn: OTP_TTL,
    resendAfter: RESEND_COOLDOWN,
  };
};

// Verify OTP
export const verifyOTP = async (email, otp) => {
  email = email.trim().toLowerCase();

  const redis = getRedisClient();

  const keys = getKeys(email);

  const otpHash = createDigest(`otp:${email}:${otp}`);

  const result = await redis.eval(VERIFY_OTP_SCRIPT, {
    keys: [keys.otp],

    arguments: [otpHash, String(MAX_ATTEMPTS)],
  });

  if (result === -1) {
    throw createError("OTP expired or not found", 400);
  }

  if (result === -2) {
    throw createError("Maximum verification attempts exceeded", 429);
  }

  if (result === 0) {
    throw createError("Invalid OTP", 400);
  }

  return true;
};
