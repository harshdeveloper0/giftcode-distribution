"use client";

import { useEffect } from "react";

export default function DeviceHeartbeat() {
  useEffect(() => {
    async function sendHeartbeat() {
      try {
        await fetch("/api/device/heartbeat", {
          method: "POST",
          cache: "no-store",
        });
      } catch (error) {
        console.error("Heartbeat error:", error);
      }
    }

    sendHeartbeat();

    const interval = setInterval(sendHeartbeat, 30000);

    return () => clearInterval(interval);
  }, []);

  return null;
}