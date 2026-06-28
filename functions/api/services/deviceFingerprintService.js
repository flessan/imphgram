// functions/api/services/deviceFingerprintService.js

// Cache device yang sudah diblacklist agar tidak perlu query DB tiap request
let blacklistedCache = new Set();
let cacheExpiresAt = 0;
const CACHE_TTL_MS = 5 * 60 * 1000; // Refresh cache tiap 5 menit

const refreshBlacklist = async (prisma) => {
  try {
    const docs = await prisma.blockedDevice.findMany({
      where: { isBlocked: true },
      select: { deviceId: true }
    });
    blacklistedCache = new Set(docs.map(d => d.deviceId));
    cacheExpiresAt = Date.now() + CACHE_TTL_MS;
  } catch (error) {
    console.error('[FingerprintService] Failed to refresh blacklist:', error);
  }
};

export const isDeviceBlocked = async (prisma, deviceId) => {
  if (Date.now() > cacheExpiresAt) {
    await refreshBlacklist(prisma);
  }
  return blacklistedCache.has(deviceId);
};

export const recordDevice = async (prisma, deviceId, userId, ip) => {
  try {
    // Fetch existing device record
    const existing = await prisma.blockedDevice.findUnique({
      where: { deviceId }
    });

    const newActivity = { userId, ip, time: new Date().toISOString() };
    let activityArray = [];

    if (existing) {
      activityArray = Array.isArray(existing.activity) ? existing.activity : [];
      // Push and slice to keep only 50 activities
      activityArray.push(newActivity);
      if (activityArray.length > 50) {
        activityArray = activityArray.slice(-50);
      }

      await prisma.blockedDevice.update({
        where: { deviceId },
        data: {
          lastSeenAt: new Date(),
          activity: activityArray
        }
      });
    } else {
      activityArray = [newActivity];
      await prisma.blockedDevice.create({
        data: {
          deviceId,
          isBlocked: false,
          activity: activityArray,
          lastSeenAt: new Date()
        }
      });
    }
  } catch (error) {
    console.error('[FingerprintService] Failed to record device activity:', error);
  }
};

export const blockDevice = async (prisma, deviceId, reason) => {
  await prisma.blockedDevice.upsert({
    where: { deviceId },
    update: {
      isBlocked: true,
      blockedReason: reason,
      blockedAt: new Date()
    },
    create: {
      deviceId,
      isBlocked: true,
      blockedReason: reason,
      blockedAt: new Date()
    }
  });
  blacklistedCache.add(deviceId); // Update cache langsung
};
