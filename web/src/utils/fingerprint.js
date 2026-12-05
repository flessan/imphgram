// Fingerprinting is an optional anti-abuse signal. Keep the library out of the
// application startup graph and allow auth/post flows to continue when unavailable.
let fpPromise = null;

export const initFingerprint = () => {
  if (!fpPromise) {
    fpPromise = import('@fingerprintjs/fingerprintjs')
      .then(({ default: FingerprintJS }) => FingerprintJS.load())
      .catch((error) => {
        fpPromise = null;
        throw error;
      });
  }
  return fpPromise;
};

export const getFingerprint = async () => {
  try {
    const fp = await initFingerprint();
    const result = await fp.get();
    return result.visitorId;
  } catch (error) {
    console.warn('[IMPHGRAM] Fingerprint unavailable; continuing without it.', error);
    return null;
  }
};
