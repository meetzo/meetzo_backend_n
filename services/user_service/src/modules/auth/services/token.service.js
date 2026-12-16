import jwt from "jsonwebtoken";

const getJWTConfig = () => {
  if (!process.env.JWT_ACCESS_SECRET) {
    throw new Error("JWT_ACCESS_SECRET is missing");
  }

  return {
    secret: process.env.JWT_ACCESS_SECRET,
    issuer: process.env.JWT_ISSUER || "meetzo",
    audience: process.env.JWT_AUDIENCE || "meetzo-api",
    expiresIn: process.env.JWT_ACCESS_EXPIRY || "15m",
  };
};

// Generate access token
export const generateAccessToken = (user) => {
  const config = getJWTConfig();

  return jwt.sign(
    {
      role: user.role,
      type: "access",
    },
    config.secret,
    {
      subject: user._id.toString(),
      expiresIn: config.expiresIn,
      issuer: config.issuer,
      audience: config.audience,
      algorithm: "HS256",
    }
  );
};

// Verify access token
export const verifyAccessToken = (token) => {
  const config = getJWTConfig();

  return jwt.verify(token, config.secret, {
    algorithms: ["HS256"],
    issuer: config.issuer,
    audience: config.audience,
  });
};