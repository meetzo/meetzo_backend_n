import { requestLoginOTP, authenticateUser ,getLoggedInUser } from "../services/auth.service.js";

import {
  sendOTPSchema,
  verifyOTPSchema,

} from "../validators/auth.validator.js";

export const sendOTPController = async (req, res, next) => {
  try {
    const validation = sendOTPSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid email address",
      });
    }

    const result = await requestLoginOTP(validation.data.email);

    return res.status(202).json({
      success: true,
      message: "OTP email queued successfully",
      data: result,
    });
  } catch (error) {
    next(error);
  }
};

export const verifyOTPController = async (req, res, next) => {
  try {
    const validation = verifyOTPSchema.safeParse(req.body);

    if (!validation.success) {
      return res.status(400).json({
        success: false,
        message: "Invalid email or OTP format",
      });
    }

    const { email, otp } = validation.data;

    const result = await authenticateUser(email, otp);

    return res.status(200).json({
      success: true,

      message: result.isNewUser
        ? "Account created successfully"
        : "Login successful",

      data: result,
    });
  } catch (error) {
    next(error);
  }
};
export const getUserController = async (req, res, next) => {
  try {
    const userId = req.user.userId;

    const user = await getLoggedInUser(userId);

    res.set("Cache-Control", "no-store");

    return res.status(200).json({
      success: true,
      message: "User details fetched successfully",
      data: user,
    });
  } catch (error) {
    next(error);
  }
};
