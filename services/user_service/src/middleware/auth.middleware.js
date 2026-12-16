import mongoose from "mongoose";

import {
  verifyAccessToken,
} from "../modules/auth/services/token.service.js";

export const authenticate = (req, res, next) => {
  const authorization = req.headers.authorization;

  const match = authorization?.match(
    /^Bearer\s+(\S+)$/i
  );

  if (!match) {
    return res.status(401).json({
      success: false,
      code: "TOKEN_REQUIRED",
      message: "Authentication required",
    });
  }

  try {
    const token = match[1];

    const decoded = verifyAccessToken(token);

    if (
      decoded.type !== "access" ||
      typeof decoded.sub !== "string" ||
      !mongoose.isObjectIdOrHexString(decoded.sub)
    ) {
      return res.status(401).json({
        success: false,
        code: "INVALID_TOKEN",
        message: "Invalid access token",
      });
    }

    req.user = {
      userId: decoded.sub,
      role: decoded.role,
    };

    return next();

  } catch (error) {
    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        code: "TOKEN_EXPIRED",
        message: "Access token has expired",
      });
    }

    if (
      error.name === "JsonWebTokenError" ||
      error.name === "NotBeforeError"
    ) {
      return res.status(401).json({
        success: false,
        code: "INVALID_TOKEN",
        message: "Invalid access token",
      });
    }

    return next(error);
  }
};