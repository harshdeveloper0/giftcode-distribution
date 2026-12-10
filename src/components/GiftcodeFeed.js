
"use client";

import { useRouter } from "next/navigation";
import MiniBrowser from "@/components/MiniBrowser";
import { createClient } from "@ably/pubsub-device";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

function formatDate(value) {
  if (!value) return "Just now";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Unknown";

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatDelay(milliseconds = 0) {
  const seconds = Math.floor(milliseconds / 1000);

  if (seconds < 60) return `${seconds}s`;

  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return remainingSeconds
    ? `${minutes}m ${remainingSeconds}s`
    : `${minutes}m`;
}

function GiftcodeCard({ item, onCopy, copied }) {
  return (
    <article className="min-w-0 overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:border-blue-200 hover:shadow-md">

      <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-4 py-4 sm:px-5">
        <div className="min-w-0">
          <p className="text-xs font-bold uppercase tracking-wider text-blue-600">
            {item.game}
          </p>

          <p className="mt-1 text-xs text-slate-400">
            Published {formatDate(item.broadcastAt)}
          </p>
        </div>

        <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold text-emerald-700">
          Available
        </span>
      </div>

      <div className="p-4 sm:p-5">
        {item.note && (
          <p className="mb-3 break-words text-xs leading-5 text-slate-500">
            {item.note}
          </p>
        )}

        <div className="flex min-w-0 items-center gap-2 rounded-xl border border-dashed border-blue-200 bg-blue-50/60 p-3">
          <code className="min-w-0 flex-1 break-all font-mono text-sm font-bold tracking-wide text-slate-900 sm:text-base">
            {item.code}
          </code>

          <button
            type="button"
            onClick={() => onCopy(item)}
            className={`shrink-0 rounded-lg px-3 py-2 text-xs font-semibold transition ${
              copied
                ? "bg-emerald-600 text-white"
                : "bg-blue-600 text-white hover:bg-blue-700"
            }`}
          >
            {copied ? "Copied ✓" : "Copy"}
          </button>
        </div>

        <div className="mt-3 flex items-center justify-between gap-2">
          <span className="text-[10px] text-slate-400">
            Delivery delay
          </span>

          <span className="text-[10px] font-semibold text-slate-600">
            {formatDelay(item.deliveryDelayMs)}
          </span>
        </div>
      </div>
    </article>
  );
}

export default function GiftcodeFeed() {
  const router = useRouter();

  const [codes, setCodes] = useState([]);
  const [deviceType, setDeviceType] = useState("");
  const [search, setSearch] = useState("");
  const [selectedGame, setSelectedGame] = useState("all");

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);
  const [realtimeStatus, setRealtimeStatus] = useState("connecting");
  const [browserOpen, setBrowserOpen] = useState(false);

  // Notification states
  const [toast, setToast] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(false);

  // Refs
  const seenCodeIds = useRef(null);
  const soundEnabledRef = useRef(false);
  const audioContextRef = useRef(null);
  const requestInFlightRef = useRef(false);
  const nextAvailableTimerRef = useRef(null);
  const lastCopyAtRef = useRef(null);

  // Notification sound
  function playNotificationSound() {
    const context = audioContextRef.current;

    if (!context || context.state !== "running") return;

    const startTime = context.currentTime;

    [880, 1174].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();

      const noteStart = startTime + index * 0.16;

      oscillator.type = "sine";

      oscillator.frequency.setValueAtTime(
        frequency,
        noteStart
      );

      gain.gain.setValueAtTime(0.0001, noteStart);

      gain.gain.exponentialRampToValueAtTime(
        0.12,
        noteStart + 0.025
      );

      gain.gain.exponentialRampToValueAtTime(
        0.0001,
        noteStart + 0.22
      );

      oscillator.connect(gain);
      gain.connect(context.destination);

      oscillator.start(noteStart);
      oscillator.stop(noteStart + 0.23);
    });
  }

  // Enable / disable sound
  async function toggleSound() {
    try {
      if (soundEnabledRef.current) {
        soundEnabledRef.current = false;
        setSoundEnabled(false);
        return;
      }

      const AudioContextClass =
        window.AudioContext || window.webkitAudioContext;

      if (!AudioContextClass) {
        setError("Sound is not supported by this browser.");
        return;
      }

      const context =
        audioContextRef.current ||
        new AudioContextClass();

      audioContextRef.current = context;

      await context.resume();

      if (context.state !== "running") {
        throw new Error("Audio could not be enabled.");
      }

      soundEnabledRef.current = true;
      setSoundEnabled(true);

      // Test sound on enabling.
      playNotificationSound();
    } catch (err) {
      setError(
        err.message || "Unable to enable notification sound."
      );
    }
  }

  // Load giftcodes and detect newly available codes
  const loadCodes = useCallback(
    async (manual = false) => {
      if (requestInFlightRef.current) return;

      requestInFlightRef.current = true;

      if (manual) setRefreshing(true);

      try {
        const response = await fetch("/api/giftcodes", {
          method: "GET",
          cache: "no-store",
        });

        const data = await response.json();

        if (response.status === 401) {
          router.replace("/login");
          router.refresh();
          return;
        }

        if (!response.ok) {
          throw new Error(
            data.message || "Unable to load giftcodes."
          );
        }

        const incomingCodes = data.codes || [];

        // Schedule a precise refetch for the next delayed code. This keeps
        // delivery timing accurate even though the initial realtime event
        // is emitted immediately when the admin publishes the code.
        if (nextAvailableTimerRef.current) {
          window.clearTimeout(nextAvailableTimerRef.current);
          nextAvailableTimerRef.current = null;
        }

        if (data.nextAvailableAt) {
          const nextAt = new Date(data.nextAvailableAt).getTime();
          if (Number.isFinite(nextAt) && nextAt > Date.now()) {
            const waitMs = Math.min(nextAt - Date.now() + 250, 2147483000);
            nextAvailableTimerRef.current = window.setTimeout(() => {
              nextAvailableTimerRef.current = null;
              loadCodes();
            }, Math.max(1000, waitMs));
          }
        }

        if (seenCodeIds.current === null) {
          // Initial page load: don't notify old codes.
          seenCodeIds.current = new Set(
            incomingCodes.map((item) => item.id)
          );
        } else {
          const newCodes = incomingCodes.filter(
            (item) => !seenCodeIds.current.has(item.id)
          );

          // Remember every code so it won't notify repeatedly.
          incomingCodes.forEach((item) => {
            seenCodeIds.current.add(item.id);
          });

          if (newCodes.length > 0) {
            setToast({
              count: newCodes.length,
              items: newCodes.slice(0, 3),
            });

            if (soundEnabledRef.current) {
              playNotificationSound();
            }
          }
        }

        setCodes(incomingCodes);
        setDeviceType(data.deviceType || "");
        setLastUpdated(new Date());
        setError("");
      } catch (err) {
        setError(
          err.message || "Unable to load giftcodes."
        );
      } finally {
        requestInFlightRef.current = false;
        setLoading(false);
        setRefreshing(false);
      }
    },
    [router]
  );

  // Initial load and safety polling. When Ably is healthy, polling is only
  // a 30-second recovery fallback; without Ably it stays at 5 seconds.
  useEffect(() => {
    loadCodes();

    const intervalMs = realtimeStatus === "connected" ? 30000 : 5000;
    const interval = window.setInterval(() => {
      loadCodes();
    }, intervalMs);

    return () => window.clearInterval(interval);
  }, [loadCodes, realtimeStatus]);

  // Subscribe to the shared Ably channel using a short-lived, subscribe-only
  // token issued by our authenticated Next.js route.
  useEffect(() => {
    let client;
    let channel;
    let cancelled = false;

    const setStatus = (status) => {
      if (!cancelled) setRealtimeStatus(status);
    };

    const handleUpdate = () => {
      loadCodes();
      // If a request was already in flight when the event arrived, retry once.
      window.setTimeout(() => {
        if (!cancelled) loadCodes();
      }, 1200);
    };

    const handleConnected = () => setStatus("connected");
    const handleDisconnected = () => setStatus("reconnecting");
    const handleFailed = () => setStatus("fallback");

    async function connectRealtime() {
      try {
        client = createClient({ authUrl: "/api/ably/token" });
        channel = client.channels.get("giftcode-updates");

        client.connection.on("connected", handleConnected);
        client.connection.on("disconnected", handleDisconnected);
        client.connection.on("suspended", handleDisconnected);
        client.connection.on("failed", handleFailed);

        await channel.subscribe("giftcode-updated", handleUpdate);
        setStatus("connected");
      } catch (realtimeError) {
        console.warn("Ably connection unavailable; using polling fallback:", realtimeError);
        setStatus("fallback");
      }
    }

    connectRealtime();

    return () => {
      cancelled = true;
      if (channel) {
        channel.unsubscribe("giftcode-updated", handleUpdate);
      }
      if (client) {
        client.connection.off("connected", handleConnected);
        client.connection.off("disconnected", handleDisconnected);
        client.connection.off("suspended", handleDisconnected);
        client.connection.off("failed", handleFailed);
        client.close();
      }
    };
  }, [loadCodes]);

  // Automatically hide notification.
  useEffect(() => {
    if (!toast) return;

    const timeout = window.setTimeout(() => {
      setToast(null);
    }, 5000);

    return () => window.clearTimeout(timeout);
  }, [toast]);

  // Clear copied state.
  useEffect(() => {
    if (!copiedId) return;

    const timeout = window.setTimeout(() => {
      setCopiedId("");
    }, 1800);

    return () => window.clearTimeout(timeout);
  }, [copiedId]);

  // Audio and scheduled-delivery timer cleanup.
  useEffect(() => {
    return () => {
      soundEnabledRef.current = false;

      if (nextAvailableTimerRef.current) {
        window.clearTimeout(nextAvailableTimerRef.current);
        nextAvailableTimerRef.current = null;
      }

      if (audioContextRef.current) {
        audioContextRef.current.close().catch(() => {});
        audioContextRef.current = null;
      }
    };
  }, []);

  // Game options
  const games = useMemo(() => {
    return [
      ...new Set(codes.map((item) => item.game)),
    ].sort((a, b) => a.localeCompare(b));
  }, [codes]);

  // Search and game filtering
  const filteredCodes = useMemo(() => {
    const query = search.trim().toLowerCase();

    return codes.filter((item) => {
      const matchesGame =
        selectedGame === "all" ||
        item.game === selectedGame;

      const matchesSearch =
        !query ||
        item.game?.toLowerCase().includes(query) ||
        item.code?.toLowerCase().includes(query) ||
        item.note?.toLowerCase().includes(query);

      return matchesGame && matchesSearch;
    });
  }, [codes, search, selectedGame]);

  // Copy code and record the successful copy action for the automation monitor.
  async function handleCopy(item) {
    try {
      await navigator.clipboard.writeText(item.code);

      const now = performance.now();
      const previous = lastCopyAtRef.current;
      const clientIntervalMs =
        previous === null ? null : Math.max(0, Math.round(now - previous));
      lastCopyAtRef.current = now;

      // Activity logging must never interrupt the user's copy action.
      fetch("/api/activity/copy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          giftcodeId: item.id,
          clientIntervalMs,
        }),
        keepalive: true,
      }).catch((trackingError) => {
        console.warn("Copy activity could not be recorded:", trackingError);
      });

      setCopiedId(item.id);
    } catch {
      setError(
        "Unable to copy. Please copy the code manually."
      );
    }
  }

  const nextCode = codes[0] || null;

  return (
    <div className="mx-auto w-full max-w-[1200px] space-y-5 px-3 pb-28 pt-4 sm:space-y-7 sm:px-6 sm:pb-8 sm:pt-6">
      <MiniBrowser onOpenChange={setBrowserOpen} nextCode={nextCode} onCopy={handleCopy} copiedId={copiedId} />

      {!browserOpen && <>
      {/* New code toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-4 top-20 z-[100] w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-emerald-200 bg-white p-4 shadow-2xl shadow-slate-900/10"
        >
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-lg text-emerald-700">
                ✓
              </div>

              <div className="min-w-0">
                <p className="text-sm font-bold text-slate-900">
                  New giftcode received!
                </p>

                <p className="mt-1 text-xs text-slate-500">
                  {toast.count} new code
                  {toast.count > 1 ? "s" : ""} available.
                </p>

                {toast.items.map((item) => (
                  <p
                    key={item.id}
                    className="mt-2 break-all text-xs font-semibold text-emerald-700"
                  >
                    {item.game}: {item.code}
                  </p>
                ))}
              </div>
            </div>

            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Dismiss notification"
              className="shrink-0 text-lg text-slate-400 hover:text-slate-700"
            >
              ×
            </button>
          </div>
        </div>
      )}

      {/* Welcome */}
      <section className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-[#172554] via-[#1e40af] to-[#2563eb] p-5 text-white shadow-lg shadow-blue-900/10 sm:rounded-3xl sm:p-8">
        <div className="absolute -right-20 -top-24 h-64 w-64 rounded-full border border-white/10" />
        <div className="absolute -bottom-32 right-32 h-64 w-64 rounded-full border border-white/10" />

        <div className="relative">
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-blue-200">
            Member Portal
          </p>

          <h1 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">
            Your Giftcodes
          </h1>

          <p className="mt-2 max-w-xl text-sm leading-6 text-blue-100">
            All giftcodes available for your connected device,
            organized in one place.
          </p>

          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] font-medium text-white">
              Device: {deviceType || "Checking..."}
            </span>

            <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5 text-[10px] font-medium text-white">
              {codes.length} available codes
            </span>
          </div>
        </div>
      </section>

      {/* Available codes and controls */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Available Codes
          </h2>

          <p className="mt-1 text-xs text-slate-400">
            Codes appear when their delivery time is reached.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">

          <span
            className={`rounded-xl px-3 py-2.5 text-[10px] font-semibold ${
              realtimeStatus === "connected"
                ? "bg-emerald-50 text-emerald-700"
                : "bg-amber-50 text-amber-700"
            }`}
          >
            {realtimeStatus === "connected"
              ? "● Live updates"
              : realtimeStatus === "connecting" || realtimeStatus === "reconnecting"
                ? "◌ Connecting"
                : "Polling fallback"}
          </span>

          <span className="hidden text-[10px] text-slate-400 sm:block">
            Updated:{" "}
            {lastUpdated
              ? lastUpdated.toLocaleTimeString()
              : "—"}
          </span>

          <button
            type="button"
            onClick={toggleSound}
            className={`rounded-xl border px-3 py-2.5 text-xs font-semibold transition ${
              soundEnabled
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            }`}
          >
            {soundEnabled ? "♫ Sound On" : "♫ Enable Sound"}
          </button>

          <button
            type="button"
            onClick={() => loadCodes(true)}
            disabled={refreshing}
            className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
          >
            {refreshing ? "Refreshing..." : "↻ Refresh"}
          </button>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-600">
          <p className="break-words">{error}</p>

          <button
            type="button"
            onClick={() => setError("")}
            className="shrink-0 font-bold"
          >
            ×
          </button>
        </div>
      )}

      {/* Search */}
      <section className="flex min-w-0 flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search game, code or message..."
          className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
        />

        <select
          value={selectedGame}
          onChange={(event) =>
            setSelectedGame(event.target.value)
          }
          className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-700 outline-none focus:border-blue-500 sm:w-52"
        >
          <option value="all">All Games</option>

          {games.map((game) => (
            <option key={game} value={game}>
              {game}
            </option>
          ))}
        </select>
      </section>

      {/* Giftcode feed */}
      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center">
          <div className="mx-auto h-7 w-7 animate-spin rounded-full border-2 border-slate-200 border-t-blue-600" />

          <p className="mt-4 text-sm font-medium text-slate-700">
            Loading your giftcodes...
          </p>
        </div>
      ) : filteredCodes.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white px-5 py-14 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-2xl text-blue-600">
            ✦
          </div>

          <h3 className="mt-4 text-base font-bold text-slate-900">
            No giftcodes available
          </h3>

          <p className="mx-auto mt-2 max-w-sm text-xs leading-5 text-slate-500">
            New codes will appear here when they are published
            and become available for your device.
          </p>

          <button
            type="button"
            onClick={() => loadCodes(true)}
            className="mt-5 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-blue-700"
          >
            Check Again
          </button>
        </div>
      ) : (
        <div className="space-y-7">
          {games
            .filter((game) =>
              filteredCodes.some(
                (item) => item.game === game
              )
            )
            .filter(
              (game) =>
                selectedGame === "all" ||
                game === selectedGame
            )
            .map((game) => {
              const gameCodes = filteredCodes.filter(
                (item) => item.game === game
              );

              return (
                <section key={game} className="space-y-4">
                  <div className="flex items-center justify-between gap-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        {game}
                      </h3>

                      <p className="mt-1 text-[10px] text-slate-400">
                        Giftcodes for {game}
                      </p>
                    </div>

                    <span className="rounded-lg bg-blue-50 px-3 py-1.5 text-[10px] font-bold text-blue-700">
                      {gameCodes.length} codes
                    </span>
                  </div>

                  <div className="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
                    {gameCodes.map((item) => (
                      <GiftcodeCard
                        key={item.id}
                        item={item}
                        copied={copiedId === item.id}
                        onCopy={handleCopy}
                      />
                    ))}
                  </div>
                </section>
              );
            })}
        </div>
      )}

      <p className="pb-4 text-center text-[10px] text-slate-400">
        GiftcodeHub · Codes are shown according to your device's
        delivery settings.
      </p>
      </>}
    </div>
  );
}
