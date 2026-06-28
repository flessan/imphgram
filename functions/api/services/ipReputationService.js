// functions/api/services/ipReputationService.js

// Cache hasil cek IP agar tidak memanggil API untuk IP yang sama berulang kali
// Format: Map<ip, { result, expiresAt }>
const ipCache = new Map();
const CACHE_TTL_MS = 60 * 60 * 1000; // Cache 1 jam per IP

export const checkIpReputation = async (ip) => {
  // Lewati check untuk localhost (development)
  if (ip === '127.0.0.1' || ip === '::1' || ip === '::ffff:127.0.0.1' || ip === 'unknown') {
    return { isSuspicious: false, reason: null };
  }

  // Lazy cleanup of expired cache entries if cache grows too large
  if (ipCache.size > 1000) {
    const now = Date.now();
    for (const [key, entry] of ipCache.entries()) {
      if (entry.expiresAt <= now) {
        ipCache.delete(key);
      }
    }
  }

  // Cek cache dulu
  const cached = ipCache.get(ip);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.result;
  }

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 2000); // Timeout 2 detik

    const res = await fetch(
      `http://ip-api.com/json/${ip}?fields=status,proxy,hosting,tor,countryCode,isp`,
      { signal: controller.signal }
    );
    clearTimeout(timeoutId);

    const data = await res.json();

    if (data.status !== 'success') {
      // API gagal → fail-open (jangan blokir kalau tidak yakin)
      return { isSuspicious: false, reason: null };
    }

    const result = {
      isSuspicious: !!(data.proxy || data.hosting || data.tor),
      reason: data.tor ? 'tor'
        : data.proxy ? 'proxy'
        : data.hosting ? 'datacenter'
        : null,
      countryCode: data.countryCode,
      isp: data.isp,
    };

    // Simpan ke cache
    ipCache.set(ip, { result, expiresAt: Date.now() + CACHE_TTL_MS });

    return result;

  } catch (err) {
    // Timeout / network error → fail-open
    console.warn('[IPReputation] API error:', err.message);
    return { isSuspicious: false, reason: null };
  }
};
