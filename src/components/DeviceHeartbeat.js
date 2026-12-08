"use client";

import { useEffect } from "react";

export default function DeviceHeartbeat() {
  useEffect(() => {
    let sending = false;

    async function sendHeartbeat() {
      if (sending || document.visibilityState === "hidden") return;

      sending = true;

      try {
        const response = await fetch("/api/device/heartbeat", {
          method: "POST",
          cache: "no-store",
          credentials: "same-origin",
          keepalive: true,
        });

        if (!response.ok && response.status !== 401) {
          console.warn("Device heartbeat returned:", response.status);
        }
      } catch (error) {
        console.error("Device heartbeat error:", error);
      } finally {
        sending = false;
      }
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        sendHeartbeat();
      }
    }

    sendHeartbeat();

    const interval = setInterval(sendHeartbeat, 30000);
    window.addEventListener("focus", sendHeartbeat);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(interval);
      window.removeEventListener("focus", sendHeartbeat);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  return null;
}
