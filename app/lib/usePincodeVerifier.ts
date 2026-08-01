import { useState, useRef, useEffect, useCallback } from 'react';
import { verifyPincode } from './pincode';

interface PincodeResult {
  city?: string;
  state?: string;
}

interface UsePincodeVerifierOptions {
  /** Called with the resolved city/state once a pincode verifies successfully. */
  onSuccess: (result: PincodeResult) => void;
  /** Called with an error message when a pincode fails to verify. */
  onError: (error: string) => void;
  /** Called right before verification starts (e.g. to clear a previous error). */
  onStart?: () => void;
  /** Debounce delay in ms. Defaults to 500, matching existing behavior. */
  debounceMs?: number;
}

/**
 * Encapsulates the debounced 6-digit pincode verification pattern that was
 * previously duplicated in AddressFormModal and the checkout shipping form.
 * Callbacks are held in refs internally, so callers do not need to memoize
 * onSuccess/onError/onStart with useCallback.
 */
export function usePincodeVerifier({
  onSuccess,
  onError,
  onStart,
  debounceMs = 500,
}: UsePincodeVerifierOptions) {
  const [isVerifying, setIsVerifying] = useState(false);
  const debounceRef = useRef<NodeJS.Timeout | null>(null);

  const onSuccessRef = useRef(onSuccess);
  const onErrorRef = useRef(onError);
  const onStartRef = useRef(onStart);
  onSuccessRef.current = onSuccess;
  onErrorRef.current = onError;
  onStartRef.current = onStart;

  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, []);

  const verify = useCallback(async (pincode: string) => {
    if (pincode.length !== 6) return;
    onStartRef.current?.();
    setIsVerifying(true);
    const result = await verifyPincode(pincode);
    setIsVerifying(false);
    if (result.valid) {
      onSuccessRef.current({ city: result.city, state: result.state });
    } else {
      onErrorRef.current(result.error || 'Invalid PIN code.');
    }
  }, []);

  const verifyDebounced = useCallback(
    (pincode: string) => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      if (pincode.length === 6) {
        debounceRef.current = setTimeout(() => {
          verify(pincode);
        }, debounceMs);
      }
    },
    [verify, debounceMs]
  );

  return { isVerifying, verify, verifyDebounced };
}
