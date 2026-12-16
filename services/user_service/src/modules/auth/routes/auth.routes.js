// import express from "express";
// import { authenticateUser } from "../services/auth.service.js";

// import {
//   sendOTPController,
//   verifyOTPController,
//   getUserController,
// } from "../controllers/auth.controller.js";

// const router = express.Router();

// router.post("/send-otp", sendOTPController);

// router.post("/verify-otp", verifyOTPController);

// router.post("/resend-otp", sendOTPController);
// router.get("/get_me", authenticateUser, getUserController);

// export default router;


import express from "express";

import {
  authenticate,
} from "../../../middleware/auth.middleware.js";

import {
  sendOTPController,
  verifyOTPController,
  getUserController,
} from "../controllers/auth.controller.js";

const router = express.Router();

// Public routes
router.post("/send-otp", sendOTPController);
router.post("/verify-otp", verifyOTPController);
router.post("/resend-otp", sendOTPController);

// Protected routes
router.get("/get_me", authenticate, getUserController);

export default router;