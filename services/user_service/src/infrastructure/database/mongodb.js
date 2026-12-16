import mongoose from "mongoose";

export const connectDB = async () => {
  try {
    if (!process.env.MONGO_URI) {
      throw new Error("MONGO_URI is not defined");
    }

    const connection = await mongoose.connect(process.env.MONGO_URI, {
      dbName: process.env.DB_NAME || "meetzo_user",
      maxPoolSize: 20,
      minPoolSize: 2,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
      autoIndex: process.env.NODE_ENV !== "production",
    });

    console.log(`[MongoDB] Connected: ${connection.connection.host}`);

  } catch (error) {
    console.error("[MongoDB] Connection failed:", error.message);
    throw error;
  }
};

mongoose.connection.on("disconnected", () => {
  console.warn("[MongoDB] Disconnected");
});

mongoose.connection.on("reconnected", () => {
  console.log("[MongoDB] Reconnected");
});

mongoose.connection.on("error", (error) => {
  console.error("[MongoDB] Error:", error.message);
});