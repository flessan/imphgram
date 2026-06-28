// web/src/hooks/useFormTimer.js
import { useRef } from 'react';

const useFormTimer = () => {
  // Catat waktu form pertama kali di-mount
  const loadTimeRef = useRef(Date.now());

  const getElapsedMs = () => Date.now() - loadTimeRef.current;

  return { getElapsedMs };
};

export default useFormTimer;
