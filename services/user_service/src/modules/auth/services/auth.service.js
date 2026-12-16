import { sendOTP, verifyOTP } from "./otp.service.js";

import { generateAccessToken } from "./token.service.js";

import {
  findOrCreateUser,
  updateLoginStatus,
   findUserById

} from "../repositories/user.repository.js";

export const requestLoginOTP = async (email) => {
  return sendOTP(email);
};

export const authenticateUser = async (email, otp) => {
  email = email.trim().toLowerCase();

  // Verify and consume OTP
  await verifyOTP(email, otp);

  // Find existing user or create new user
  const { user, isNewUser } = await findOrCreateUser(email);

  // Restrict blocked or suspended accounts
  if (user.status !== "ACTIVE") {
    const error = new Error("Account is unavailable");
    error.statusCode = 403;
    throw error;
  }

  // Update last login
  const updatedUser = await updateLoginStatus(user._id);

  if (!updatedUser) {
    const error = new Error("Account is unavailable");
    error.statusCode = 403;
    throw error;
  }

  // Generate JWT
  const accessToken = generateAccessToken(updatedUser);

  return {
    accessToken,

    tokenType: "Bearer",

    isNewUser,

    user: {
      id: updatedUser._id,
      email: updatedUser.email,
      role: updatedUser.role,
      isEmailVerified: updatedUser.isEmailVerified,
      isProfileCompleted: updatedUser.isProfileCompleted,
    },
  };
};



export const getLoggedInUser = async (userId) => {
  // Fetch from Redis cache or MongoDB
  const user = await findUserById(userId);

  if (!user) {
    const error = new Error("User not found");
    error.statusCode = 404;
    throw error;
  }

  return {
    id: user._id.toString(),
    email: user.email,
    role: user.role,
    status: user.status,
    isEmailVerified: user.isEmailVerified,
    isProfileCompleted: user.isProfileCompleted,
    lastLoginAt: user.lastLoginAt,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  };
};