// web/src/utils/fingerprint.js
import FingerprintJS from '@fingerprintjs/fingerprintjs';

let fpPromise = null;

// Inisialisasi satu kali saat app pertama load
export const initFingerprint = () => {
  if (!fpPromise) {
    fpPromise = FingerprintJS.load();
  }
  return fpPromise;
};

export const getFingerprint = async () => {
  const fp = await initFingerprint();
  const result = await fp.get();
  return result.visitorId; // String hash unik per device/browser
};
