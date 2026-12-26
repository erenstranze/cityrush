"use client";

import { useCallback, useEffect, useState } from "react";

export interface DeviceGeoPosition {
  latitude: number;
  longitude: number;
  accuracyMeters: number;
  timestamp: number;
}

export type GeolocationStatus =
  | "idle"
  | "requesting"
  | "ready"
  | "denied"
  | "unavailable"
  | "unsupported";

export interface GeolocationErrorInfo {
  code:
    | "PERMISSION_DENIED"
    | "POSITION_UNAVAILABLE"
    | "TIMEOUT"
    | "UNSUPPORTED";
  message: string;
}

export interface UseGeolocationResult {
  status: GeolocationStatus;
  position: DeviceGeoPosition | null;
  error: GeolocationErrorInfo | null;
  retry: () => void;
}

/**
 * Watches the device GPS while enabled and exposes the latest fix.
 * Client coordinates are only used for live gameplay HUD/map display;
 * the server re-validates coordinates and accuracy on verification.
 */
export function useGeolocation(enabled: boolean): UseGeolocationResult {
  const [status, setStatus] = useState<GeolocationStatus>(
    enabled ? "requesting" : "idle",
  );
  const [position, setPosition] = useState<DeviceGeoPosition | null>(null);
  const [error, setError] = useState<GeolocationErrorInfo | null>(null);
  const [retryKey, setRetryKey] = useState(0);

  const retry = useCallback(() => {
    setError(null);
    setStatus("requesting");
    setRetryKey((value) => value + 1);
  }, []);

  useEffect(() => {
    if (!enabled) return;

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      const timer = window.setTimeout(() => {
        setStatus("unsupported");
        setError({
          code: "UNSUPPORTED",
          message: "Bu tarayıcı konum hizmetini desteklemiyor.",
        });
      }, 0);
      return () => window.clearTimeout(timer);
    }

    let active = true;
    const watchId = navigator.geolocation.watchPosition(
      (geo) => {
        if (!active) return;
        setPosition({
          latitude: geo.coords.latitude,
          longitude: geo.coords.longitude,
          accuracyMeters: geo.coords.accuracy,
          timestamp: geo.timestamp,
        });
        setError(null);
        setStatus("ready");
      },
      (geoError) => {
        if (!active) return;
        if (geoError.code === geoError.PERMISSION_DENIED) {
          setStatus("denied");
          setError({
            code: "PERMISSION_DENIED",
            message: "Konum izni gerekli",
          });
        } else if (geoError.code === geoError.POSITION_UNAVAILABLE) {
          setStatus("unavailable");
          setError({
            code: "POSITION_UNAVAILABLE",
            message: "Konum bilgisi alınamadı. GPS sinyalini kontrol et.",
          });
        } else {
          setStatus("unavailable");
          setError({
            code: "TIMEOUT",
            message: "Konum alınamadı. GPS sinyalini kontrol edip tekrar dene.",
          });
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 1000,
        timeout: 12000,
      },
    );

    return () => {
      active = false;
      navigator.geolocation.clearWatch(watchId);
    };
  }, [enabled, retryKey]);

  const effectiveStatus: GeolocationStatus =
    enabled && status === "idle" ? "requesting" : enabled ? status : "idle";

  return { status: effectiveStatus, position, error, retry };
}
