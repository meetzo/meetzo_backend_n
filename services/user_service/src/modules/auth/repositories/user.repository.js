// import User from "../models/user.model.js";
// import {
//   getCache,
//   setCache,
//   deleteCache,
// } from "../../../infrastructure/redis/cache.js";

// import { getRedisKey } from "../../../infrastructure/redis/connection.js";

// export const findOrCreateUser = async (email) => {
//   try {
//     const result = await User.findOneAndUpdate(
//       { email },

//       {
//         $setOnInsert: {
//           email,
//           isEmailVerified: true,
//           isProfileCompleted: false,
//           role: "USER",
//           status: "ACTIVE",
//         },
//       },

//       {
//         upsert: true,
//         new: true,
//         runValidators: true,
//         setDefaultsOnInsert: true,
//         includeResultMetadata: true,
//       },
//     );

//     return {
//       user: result.value,
//       isNewUser: !result.lastErrorObject.updatedExisting,
//     };
//   } catch (error) {
//     if (error.code !== 11000) {
//       throw error;
//     }

//     const user = await User.findOne({ email });

//     if (!user) throw error;

//     return {
//       user,
//       isNewUser: false,
//     };
//   }
// };

// // export const updateLoginStatus = async (userId) => {
// //   return User.findOneAndUpdate(
// //     {
// //       _id: userId,
// //       status: "ACTIVE",
// //     },
// //     {
// //       $set: {
// //         lastLoginAt: new Date(),
// //         isEmailVerified: true,
// //       },
// //     },
// //     {
// //       new: true,
// //     },
// //   );
// // };

// export const findUserById = async (userId) => {
//   const cacheKey = getRedisKey("user", userId.toString());

//   const cacheTTL = Number(process.env.USER_CACHE_TTL || 172800);

//   // 1. Check Redis cache
//   const cachedUser = await getCache(cacheKey);

//   if (cachedUser) {
//     console.log("[Cache HIT] User:", userId);

//     return cachedUser;
//   }

//   console.log("[Cache MISS] User:", userId);

//   // 2. Fetch from MongoDB
//   const user = await User.findById(userId)
//     .select(
//       "_id email role status " +
//         "isEmailVerified isProfileCompleted " +
//         "lastLoginAt createdAt updatedAt",
//     )
//     .lean()
//     .exec();

//   if (!user) {
//     return null;
//   }

//   // 3. Store in Redis for 48 hours
//   const cached = await setCache(cacheKey, user, cacheTTL);

//   if (cached) {
//     console.log(`[Cache SET] User: ${userId} | TTL: ${cacheTTL}s`);
//   }

//   // 4. Return user
//   return user;
// };

// export const invalidateUserCache = async (userId) => {
//   const cacheKey = getRedisKey("user", userId.toString());

//   const deleted = await deleteCache(cacheKey);

//   if (deleted) {
//     console.log("[Cache INVALIDATED] User:", userId);
//   } else {
//     console.warn("[Cache INVALIDATION FAILED] User:", userId);
//   }

//   return deleted;
// };

// export const updateLoginStatus = async (userId) => {
//   const user = await User.findOneAndUpdate(
//     {
//       _id: userId,
//       status: "ACTIVE",
//     },
//     {
//       $set: {
//         lastLoginAt: new Date(),
//         isEmailVerified: true,
//       },
//     },
//     {
//       new: true,
//     },
//   );

//   if (user) {
//     await invalidateUserCache(userId);
//   }

//   return user;
// };

import User from "../models/user.model.js";

import {
  getCache,
  setCache,
  deleteCache,
} from "../../../infrastructure/redis/cache.js";

import { getRedisKey } from "../../../infrastructure/redis/connection.js";

// ============================================
// Cache Configuration
// ============================================

const getUserCacheTTL = () => {
  const ttl = Number(process.env.USER_CACHE_TTL ?? 172800);

  if (!Number.isSafeInteger(ttl) || ttl <= 0) {
    console.warn("[Cache] Invalid USER_CACHE_TTL. Using default 48 hours.");

    return 172800;
  }

  return ttl;
};

// ============================================
// Find or Create User
// ============================================

export const findOrCreateUser = async (email) => {
  try {
    const result = await User.findOneAndUpdate(
      { email },
      {
        $setOnInsert: {
          email,
          isEmailVerified: true,
          isProfileCompleted: false,
          role: "USER",
          status: "ACTIVE",
        },
      },
      {
        upsert: true,
        new: true,
        runValidators: true,
        setDefaultsOnInsert: true,
        includeResultMetadata: true,
      },
    );

    return {
      user: result.value,
      isNewUser: !result.lastErrorObject.updatedExisting,
    };
  } catch (error) {
    if (error.code !== 11000) {
      throw error;
    }

    const user = await User.findOne({ email });

    if (!user) throw error;

    return {
      user,
      isNewUser: false,
    };
  }
};

// ============================================
// Find User By ID — Cache Aside Pattern
// ============================================

export const findUserById = async (userId) => {
  const startTime = Date.now();

  const cacheKey = getRedisKey("user", userId.toString());

  const cacheTTL = getUserCacheTTL();

  // 1. Check Redis Cache
  const cachedUser = await getCache(cacheKey);

  if (cachedUser) {
    console.log(`[Cache HIT] User: ${userId} | ${Date.now() - startTime}ms`);

    return cachedUser;
  }

  console.log(`[Cache MISS] User: ${userId}`);

  // 2. Fetch from MongoDB
  const dbStartTime = Date.now();

  const user = await User.findById(userId)
    .select(
      "_id email role status " +
        "isEmailVerified isProfileCompleted " +
        "lastLoginAt createdAt updatedAt",
    )
    .lean()
    .exec();

  console.log(
    `[MongoDB] User query completed in ${Date.now() - dbStartTime}ms`,
  );

  if (!user) {
    return null;
  }

  // 3. Store user in Redis
  const cached = await setCache(cacheKey, user, cacheTTL);

  if (cached) {
    console.log(`[Cache SET] User: ${userId} | TTL: ${cacheTTL}s`);
  } else {
    console.warn(`[Cache SET FAILED] User: ${userId}`);
  }

  // 4. Return MongoDB result
  console.log(`[User Repository] Total duration: ${Date.now() - startTime}ms`);

  return user;
};

// ============================================
// Invalidate User Cache
// ============================================

export const invalidateUserCache = async (userId) => {
  const cacheKey = getRedisKey("user", userId.toString());

  const deleted = await deleteCache(cacheKey);

  if (deleted) {
    console.log("[Cache INVALIDATED] User:", userId);
  } else {
    console.warn("[Cache INVALIDATION FAILED] User:", userId);
  }

  return deleted;
};

// ============================================
// Update Login Status
// ============================================

export const updateLoginStatus = async (userId) => {
  const user = await User.findOneAndUpdate(
    {
      _id: userId,
      status: "ACTIVE",
    },
    {
      $set: {
        lastLoginAt: new Date(),
        isEmailVerified: true,
      },
    },
    {
      new: true,
    },
  );

  if (user) {
    await invalidateUserCache(userId);
  }

  return user;
};
