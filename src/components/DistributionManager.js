
"use client";

import { useEffect, useMemo, useState } from "react";


// Read API responses safely. When Next.js returns an HTML error page (for
// example, a route compilation error), show a useful message instead of the
// confusing JSON parser error: Unexpected token '<'.
async function readApiJson(response, action) {
  const raw = await response.text();

  try {
    return raw ? JSON.parse(raw) : {};
  } catch {
    const contentType = response.headers.get("content-type") || "unknown";
    throw new Error(
      `Could not ${action}: server returned a non-JSON response (HTTP ${response.status}, ${contentType}). Check the Next.js terminal or deployment logs.`
    );
  }
}

const EMPTY_DELAYS = {
  androidDelaySeconds: "0",
  desktopDelaySeconds: "0",
  otherDelaySeconds: "0",
  selectedUsersDelaySeconds: "30",
  selectedOnlyDelaySeconds: "0",
};

function formatDate(value) {
  if (!value) return "Unknown";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Unknown";

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function formatDelay(ms = 0) {
  const seconds = Math.floor(Number(ms || 0) / 1000);

  if (seconds < 60) return `${seconds} sec`;

  const minutes = Math.floor(seconds / 60);
  const remaining = seconds % 60;

  return remaining
    ? `${minutes}m ${remaining}s`
    : `${minutes} min`;
}

function getDeliverySummary(config) {
  if (!config) return "All devices · Immediate";

  if (config.mode === "android") {
    return `Android only · ${formatDelay(config.androidDelayMs)}`;
  }

  if (config.mode === "desktop") {
    return `Desktop only · ${formatDelay(config.desktopDelayMs)}`;
  }

  if (config.mode === "selectedUsers") {
    return `Selected users only · ${formatDelay(config.selectedOnlyDelayMs)}`;
  }

  const summary = [
    `Android: ${formatDelay(config.androidDelayMs)}`,
    `Desktop: ${formatDelay(config.desktopDelayMs)}`,
    `Other: ${formatDelay(config.otherDelayMs)}`,
  ];

  if (config.selectedUserIds?.length) {
    summary.push(
      `${config.selectedUserIds.length} selected users: ${formatDelay(config.selectedUsersDelayMs)}`
    );
  }

  return summary.join(" · ");
}

function UserSelector({
  users,
  selectedIds,
  onToggle,
  search,
  onSearch,
  loading,
}) {
  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();

    return users.filter((user) => {
      const deviceText = (user.devices || [])
        .map((device) =>
          `${device.deviceType || ""} ${device.deviceModel || ""} ${device.os || ""} ${device.browser || ""}`
        )
        .join(" ");

      return `${user.name} ${user.phone} ${deviceText}`
        .toLowerCase()
        .includes(query);
    });
  }, [users, search]);

  return (
    <div className="space-y-3">
      <input
        type="search"
        value={search}
        onChange={(event) => onSearch(event.target.value)}
        placeholder="Search user by name or phone..."
        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-900 outline-none placeholder:text-slate-400 focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
      />

      <div className="max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white">
        {loading ? (
          <p className="p-5 text-center text-xs text-slate-500">
            Loading users...
          </p>
        ) : filteredUsers.length === 0 ? (
          <p className="p-5 text-center text-xs text-slate-500">
            No matching users found.
          </p>
        ) : (
          filteredUsers.map((user) => {
            const checked = selectedIds.includes(user.id);

            return (
              <label
                key={user.id}
                className="flex cursor-pointer items-center gap-3 border-b border-slate-100 px-4 py-3 last:border-0 hover:bg-slate-50"
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => onToggle(user.id)}
                  className="h-4 w-4 shrink-0 accent-blue-600"
                />

                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-slate-800">
                    {user.name}
                  </span>

                  <span className="mt-0.5 block text-[10px] text-slate-400">
                    {user.phone}
                  </span>

                  {user.devices?.length > 0 ? (
                    <span className="mt-2 flex flex-wrap gap-1.5">
                      {user.devices.map((device) => (
                        <span
                          key={device.id}
                          title={`${device.os || "Unknown OS"} · ${device.browser || "Unknown browser"}`}
                          className="rounded-md bg-blue-50 px-2 py-1 text-[10px] font-medium capitalize text-blue-700"
                        >
                          {device.deviceType || "other"}
                          {device.deviceModel && device.deviceModel !== "Unknown device"
                            ? ` · ${device.deviceModel}`
                            : ""}
                        </span>
                      ))}
                    </span>
                  ) : (
                    <span className="mt-2 block text-[10px] text-slate-400">
                      No registered devices
                    </span>
                  )}
                </span>

                <span className="shrink-0 text-[10px] text-slate-400">
                  {user.devices?.length ?? user.deviceCount ?? 0} devices
                </span>
              </label>
            );
          })
        )}
      </div>

      <p className="text-[10px] font-medium text-blue-600">
        {selectedIds.length} users selected
      </p>
    </div>
  );
}

function DelayInput({ label, value, onChange }) {
  return (
    <label className="block min-w-0">
      <span className="mb-2 block text-xs font-semibold text-slate-700">
        {label}
      </span>

      <div className="flex items-center gap-2">
        <input
          type="number"
          min="0"
          max="86400"
          step="1"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onBlur={(event) => {
            if (event.target.value.trim() === "") {
              onChange("0");
            }
          }}
          className="min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm font-semibold text-slate-900 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10"
        />

        <span className="text-xs text-slate-400">seconds</span>
      </div>
    </label>
  );
}
function StatCard({ title, value, note }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-xs font-medium text-slate-500">
        {title}
      </p>

      <p className="mt-3 text-3xl font-bold text-slate-900">
        {value}
      </p>

      <p className="mt-1 text-[10px] text-slate-400">
        {note}
      </p>
    </div>
  );
}

export default function DistributionManager() {
  const [games, setGames] = useState([]);
  const [users, setUsers] = useState([]);

  const [game, setGame] = useState("");
  const [code, setCode] = useState("");
  const [note, setNote] = useState("");

  const [mode, setMode] = useState("all");

  const [delays, setDelays] = useState(EMPTY_DELAYS);

  const [delayExceptions, setDelayExceptions] = useState(false);
  const [selectedUserIds, setSelectedUserIds] = useState([]);
  const [userSearch, setUserSearch] = useState("");

  const [addGameOpen, setAddGameOpen] = useState(false);
  const [newGame, setNewGame] = useState("");
  const [addingGame, setAddingGame] = useState(false);

  const [history, setHistory] = useState([]);
  const [statistics, setStatistics] = useState({
    totalBroadcasted: 0,
    totalRevoked: 0,
  });

  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [loading, setLoading] = useState(true);
  const [usersLoading, setUsersLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const inputClass =
    "w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-slate-900 outline-none placeholder:text-slate-400 transition focus:border-blue-500 focus:ring-4 focus:ring-blue-500/10";

  // Load games
  async function loadGames() {
    const response = await fetch("/api/admin/games", {
      cache: "no-store",
    });

    const data = await readApiJson(response, "load games");

    if (!response.ok) {
      throw new Error(data.message || "Unable to load games.");
    }

    const gameList = data.games || [];

    setGames(gameList);

    setGame((current) => {
      if (current && gameList.some((item) => item.name === current)) {
        return current;
      }

      return gameList[0]?.name || "";
    });
  }

  // Load active users
  async function loadUsers() {
    setUsersLoading(true);

    try {
      const response = await fetch(
        "/api/admin/distribution/targets",
        { cache: "no-store" }
      );

      const data = await readApiJson(response, "load users and devices");

      if (!response.ok) {
        throw new Error(data.message || "Unable to load users.");
      }

      setUsers(data.users || []);
    } catch (err) {
      setError(err.message || "Unable to load users.");
    } finally {
      setUsersLoading(false);
    }
  }

  // Load distribution history
  async function loadHistory(nextPage = page) {
    setLoading(true);

    try {
      const response = await fetch(
        `/api/admin/distribution?page=${nextPage}`,
        { cache: "no-store" }
      );

      const data = await readApiJson(response, "load distribution history");

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to load history."
        );
      }

      setHistory(data.codes || []);

      setStatistics(
        data.statistics || {
          totalBroadcasted: 0,
          totalRevoked: 0,
        }
      );

      setPage(data.pagination?.page || 1);
      setTotalPages(data.pagination?.totalPages || 1);
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load history.");
    } finally {
      setLoading(false);
    }
  }

  // Initial loading
  useEffect(() => {
    loadGames().catch((err) => setError(err.message));

    loadUsers();
    loadHistory(1);
  }, []);

  // Update delivery delay
  function updateDelay(key, value) {
    setDelays((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

  // Select / deselect users
  function toggleUser(id) {
    setSelectedUserIds((previous) => {
      if (previous.includes(id)) {
        return previous.filter((item) => item !== id);
      }

      if (previous.length >= 1000) {
        setError("You can select up to 1000 users.");
        return previous;
      }

      return [...previous, id];
    });

    setError("");
  }

  // Add game: intentionally not a nested form.
  async function addGame() {
    const name = newGame.trim().replace(/\s+/g, " ");

    if (!name) {
      setError("Enter a game name.");
      return;
    }

    if (name.length < 2 || name.length > 60) {
      setError("Game name must be between 2 and 60 characters.");
      return;
    }

    setAddingGame(true);
    setError("");
    setSuccess("");

    try {
      const response = await fetch("/api/admin/games", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ name }),
      });

      const data = await readApiJson(response, "add the game");

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to add game."
        );
      }

      await loadGames();

      setGame(data.game.name);
      setNewGame("");
      setAddGameOpen(false);
      setSuccess("Game added successfully.");
    } catch (err) {
      setError(err.message);
    } finally {
      setAddingGame(false);
    }
  }

  // Publish giftcode
  async function publishCode(event) {
    event.preventDefault();

    setError("");
    setSuccess("");
    const toDelay = (value) => {
      if (value === "" || value == null) return 0;

      const number = Number(value);

      if (
        !Number.isSafeInteger(number) ||
        number < 0 ||
        number > 86400
      ) {
        return null;
      }

      return number;
    };

    const normalizedDelays = {
      androidDelaySeconds: toDelay(delays.androidDelaySeconds),
      desktopDelaySeconds: toDelay(delays.desktopDelaySeconds),
      otherDelaySeconds: toDelay(delays.otherDelaySeconds),
      selectedUsersDelaySeconds: toDelay(delays.selectedUsersDelaySeconds),
      selectedOnlyDelaySeconds: toDelay(delays.selectedOnlyDelaySeconds),
    };

    if (Object.values(normalizedDelays).some((value) => value === null)) {
      setError("Delay 0 se 86400 seconds ke beech hona chahiye.");
      return;
    }
    if (!game) {
      setError("Please select a game.");
      return;
    }

    if (code.trim().length < 2) {
      setError("Please enter a valid giftcode.");
      return;
    }

    if (mode === "selectedUsers" && selectedUserIds.length === 0) {
      setError("Please select at least one user.");
      return;
    }

    if (
      mode === "all" &&
      delayExceptions &&
      selectedUserIds.length === 0
    ) {
      setError("Select users for the separate delay.");
      return;
    }

    const deliveryConfig = {
      mode,

      androidDelaySeconds:
        mode === "all" || mode === "android"
          ? normalizedDelays.androidDelaySeconds
          : 0,

      desktopDelaySeconds:
        mode === "all" || mode === "desktop"
          ? normalizedDelays.desktopDelaySeconds
          : 0,

      otherDelaySeconds: normalizedDelays.otherDelaySeconds,

      selectedUserIds:
        mode === "selectedUsers" ||
        (mode === "all" && delayExceptions)
          ? selectedUserIds
          : [],

      selectedUsersDelaySeconds:
        mode === "all" && delayExceptions
          ? normalizedDelays.selectedUsersDelaySeconds
          : 0,

      selectedOnlyDelaySeconds:
        mode === "selectedUsers"
          ? normalizedDelays.selectedOnlyDelaySeconds
          : 0,
    };
    setPublishing(true);

    try {
      const response = await fetch("/api/admin/distribution", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          game,
          code: code.trim(),
          note: note.trim(),
          deliveryConfig,
        }),
      });

      const data = await readApiJson(response, "publish the giftcode");

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to publish giftcode."
        );
      }

      setSuccess(
        data.message || "Giftcode published successfully."
      );

      setCode("");
      setNote("");
      setSelectedUserIds([]);
      setDelayExceptions(false);
      setUserSearch("");
      setDelays(EMPTY_DELAYS);

      await loadHistory(1);
    } catch (err) {
      setError(err.message);
    } finally {
      setPublishing(false);
    }
  }

  // Revoke giftcode
  async function revokeCode(id) {
    const confirmed = window.confirm(
      "Are you sure you want to revoke this giftcode?"
    );

    if (!confirmed) return;

    setError("");
    setSuccess("");

    try {
      const response = await fetch(
        `/api/admin/distribution/${id}`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            action: "revoke",
          }),
        }
      );

      const data = await readApiJson(response, "revoke the giftcode");

      if (!response.ok) {
        throw new Error(
          data.message || "Unable to revoke giftcode."
        );
      }

      setSuccess("Giftcode revoked successfully.");

      await loadHistory(page);
    } catch (err) {
      setError(err.message);
    }
  }

  const selectedUsers = users.filter((user) =>
    selectedUserIds.includes(user.id)
  );

  return (
    <div className="mx-auto w-full max-w-[1400px] space-y-7">

      {/* Page heading */}
      <div>
        <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-600">
          Distribution Center
        </p>

        <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
          Send Giftcode
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Choose who receives the code and when they receive it.
        </p>
      </div>

      {/* Statistics */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          title="Published Codes"
          value={statistics.totalBroadcasted}
          note="Active published codes"
        />

        <StatCard
          title="Revoked Codes"
          value={statistics.totalRevoked}
          note="Withdrawn codes"
        />

        <StatCard
          title="Available Users"
          value={users.length}
          note="Active user accounts"
        />
      </div>

      {/* Messages */}
      {error && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-600">
          <p>{error}</p>

          <button
            type="button"
            onClick={() => setError("")}
            className="shrink-0 font-bold"
          >
            ×
          </button>
        </div>
      )}

      {success && (
        <div className="flex items-start justify-between gap-3 rounded-xl border border-emerald-100 bg-emerald-50 p-4 text-sm text-emerald-700">
          <p>{success}</p>

          <button
            type="button"
            onClick={() => setSuccess("")}
            className="shrink-0 font-bold"
          >
            ×
          </button>
        </div>
      )}

      {/* Publish form */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

        <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
          <h2 className="text-base font-bold text-slate-900">
            New Giftcode
          </h2>

          <p className="mt-1 text-xs text-slate-400">
            Configure the game, code and delivery.
          </p>
        </div>

        <form
          onSubmit={publishCode}
          className="space-y-6 p-5 sm:p-6"
        >

          {/* Game and code */}
          <div className="grid gap-5 sm:grid-cols-2">

            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-700">
                Game
              </label>

              <select
                value={game}
                onChange={(event) => setGame(event.target.value)}
                className={inputClass}
                required
              >
                <option value="">Select game</option>

                {games.map((item) => (
                  <option key={item.id} value={item.name}>
                    {item.name}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => {
                  setAddGameOpen((value) => !value);
                  setError("");
                }}
                className="mt-2 text-xs font-semibold text-blue-600 hover:text-blue-800"
              >
                {addGameOpen ? "− Cancel" : "+ Add Game"}
              </button>

              {/* Add game - normal div, not nested form */}
              {addGameOpen && (
                <div className="mt-3 flex gap-2">
                  <input
                    value={newGame}
                    onChange={(event) =>
                      setNewGame(event.target.value)
                    }
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        addGame();
                      }
                    }}
                    placeholder="Enter game name"
                    maxLength={60}
                    className={`${inputClass} min-w-0`}
                  />

                  <button
                    type="button"
                    onClick={addGame}
                    disabled={addingGame || !newGame.trim()}
                    className="shrink-0 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white transition hover:bg-slate-700 disabled:opacity-50"
                  >
                    {addingGame ? "Adding..." : "Add"}
                  </button>
                </div>
              )}
            </div>

            <div>
              <label className="mb-2 block text-xs font-semibold text-slate-700">
                Giftcode
              </label>

              <input
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="Paste giftcode here..."
                maxLength={250}
                required
                className={inputClass}
              />
            </div>
          </div>

          {/* Optional note */}
          <div>
            <label className="mb-2 block text-xs font-semibold text-slate-700">
              Message (Optional)
            </label>

            <input
              value={note}
              onChange={(event) => setNote(event.target.value)}
              placeholder="Add a short message for users..."
              maxLength={250}
              className={inputClass}
            />
          </div>

          {/* Recipient mode */}
          <section className="rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:p-5">

            <h3 className="text-sm font-bold text-slate-900">
              Who should receive this code?
            </h3>

            <p className="mt-1 text-xs text-slate-500">
              Choose one delivery option.
            </p>

            <select
              value={mode}
              onChange={(event) => {
                setMode(event.target.value);
                setSelectedUserIds([]);
                setDelayExceptions(false);
                setUserSearch("");
                setError("");
              }}
              className={`${inputClass} mt-4`}
            >
              <option value="all">
                Everyone — Android + Desktop + Other
              </option>

              <option value="android">
                Android only
              </option>

              <option value="desktop">
                Desktop only
              </option>

              <option value="selectedUsers">
                Selected users only
              </option>
            </select>

            {/* Everyone */}
            {mode === "all" && (
              <div className="mt-5 space-y-5">

                <div>
                  <h4 className="text-xs font-bold text-slate-800">
                    Delivery timing
                  </h4>

                  <p className="mt-1 text-[11px] text-slate-500">
                    Same timing chahiye toh Android aur Desktop
                    mein same seconds set karo.
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <DelayInput
                    label="Android delay"
                    value={delays.androidDelaySeconds}
                    onChange={(value) =>
                      updateDelay("androidDelaySeconds", value)
                    }
                  />

                  <DelayInput
                    label="Desktop delay"
                    value={delays.desktopDelaySeconds}
                    onChange={(value) =>
                      updateDelay("desktopDelaySeconds", value)
                    }
                  />
                </div>

                <DelayInput
                  label="Other devices delay"
                  value={delays.otherDelaySeconds}
                  onChange={(value) =>
                    updateDelay("otherDelaySeconds", value)
                  }
                />

                <div className="rounded-xl border border-slate-200 bg-white p-4">

                  <label className="flex cursor-pointer items-start gap-3">
                    <input
                      type="checkbox"
                      checked={delayExceptions}
                      onChange={(event) => {
                        setDelayExceptions(event.target.checked);

                        if (!event.target.checked) {
                          setSelectedUserIds([]);
                          setUserSearch("");
                        }
                      }}
                      className="mt-0.5 h-4 w-4 shrink-0 accent-blue-600"
                    />

                    <span>
                      <span className="block text-xs font-bold text-slate-800">
                        Delay selected users separately
                      </span>

                      <span className="mt-1 block text-[11px] text-slate-500">
                        Baaki sabko normal timing par code milega.
                        Selected users ko alag delay milega.
                      </span>
                    </span>
                  </label>

                  {delayExceptions && (
                    <div className="mt-5 space-y-4 border-t border-slate-100 pt-4">

                      <DelayInput
                        label="Selected users delay"
                        value={delays.selectedUsersDelaySeconds}
                        onChange={(value) =>
                          updateDelay(
                            "selectedUsersDelaySeconds",
                            value
                          )
                        }
                      />

                      <UserSelector
                        users={users}
                        selectedIds={selectedUserIds}
                        onToggle={toggleUser}
                        search={userSearch}
                        onSearch={setUserSearch}
                        loading={usersLoading}
                      />
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Android only */}
            {mode === "android" && (
              <div className="mt-5 max-w-sm">
                <DelayInput
                  label="Android delivery delay"
                  value={delays.androidDelaySeconds}
                  onChange={(value) =>
                    updateDelay("androidDelaySeconds", value)
                  }
                />

                <p className="mt-2 text-[11px] text-slate-500">
                  Only Android devices will receive this code.
                </p>
              </div>
            )}

            {/* Desktop only */}
            {mode === "desktop" && (
              <div className="mt-5 max-w-sm">
                <DelayInput
                  label="Desktop delivery delay"
                  value={delays.desktopDelaySeconds}
                  onChange={(value) =>
                    updateDelay("desktopDelaySeconds", value)
                  }
                />

                <p className="mt-2 text-[11px] text-slate-500">
                  Only desktop devices will receive this code.
                </p>
              </div>
            )}

            {/* Selected users only */}
            {mode === "selectedUsers" && (
              <div className="mt-5 space-y-5">

                <div className="max-w-sm">
                  <DelayInput
                    label="Selected users delivery delay"
                    value={delays.selectedOnlyDelaySeconds}
                    onChange={(value) =>
                      updateDelay(
                        "selectedOnlyDelaySeconds",
                        value
                      )
                    }
                  />
                </div>

                <div>
                  <h4 className="mb-2 text-xs font-bold text-slate-800">
                    Select users
                  </h4>

                  <UserSelector
                    users={users}
                    selectedIds={selectedUserIds}
                    onToggle={toggleUser}
                    search={userSearch}
                    onSearch={setUserSearch}
                    loading={usersLoading}
                  />
                </div>
              </div>
            )}
          </section>

          {/* Delivery summary */}
          <div className="rounded-xl border border-blue-100 bg-blue-50/60 p-4">
            <p className="text-xs font-bold text-blue-900">
              Delivery summary
            </p>

            <p className="mt-2 text-xs leading-6 text-blue-800">
              {mode === "all" && (
                <>
                  Everyone receives the code. Android:{" "}
                  {delays.androidDelaySeconds}s, Desktop:{" "}
                  {delays.desktopDelaySeconds}s, Other:{" "}
                  {delays.otherDelaySeconds}s.

                  {delayExceptions &&
                    ` ${selectedUserIds.length} selected users receive it after ${delays.selectedUsersDelaySeconds}s.`}
                </>
              )}

              {mode === "android" && (
                <>
                  Only Android devices receive the code after{" "}
                  {delays.androidDelaySeconds} seconds.
                </>
              )}

              {mode === "desktop" && (
                <>
                  Only Desktop devices receive the code after{" "}
                  {delays.desktopDelaySeconds} seconds.
                </>
              )}

              {mode === "selectedUsers" && (
                <>
                  Only {selectedUserIds.length} selected users receive
                  the code after {delays.selectedOnlyDelaySeconds} seconds.
                </>
              )}
            </p>

            {selectedUsers.length > 0 && (
              <p className="mt-2 text-[10px] font-medium text-blue-700">
                Selected: {selectedUsers.map((user) => user.name).join(", ")}
              </p>
            )}
          </div>

          {/* Publish */}
          <button
            type="submit"
            disabled={
              publishing ||
              !game ||
              !code.trim() ||
              (mode === "selectedUsers" &&
                selectedUserIds.length === 0)
            }
            className="w-full rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto sm:min-w-56"
          >
            {publishing ? "Publishing..." : "Publish Giftcode"}
          </button>
        </form>
      </section>

      {/* Distribution History */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">

        <div className="border-b border-slate-100 px-5 py-5 sm:px-6">
          <h2 className="text-base font-bold text-slate-900">
            Distribution History
          </h2>

          <p className="mt-1 text-xs text-slate-400">
            Previously published codes and their delivery settings.
          </p>
        </div>

        {loading ? (
          <div className="p-10 text-center text-sm text-slate-500">
            Loading history...
          </div>
        ) : history.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No giftcodes published yet.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {history.map((item) => (
              <article
                key={item.id}
                className="space-y-3 p-5 sm:px-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-slate-900">
                      {item.game}
                    </p>

                    <p className="mt-1 break-all font-mono text-sm font-semibold text-blue-700">
                      {item.code}
                    </p>

                    {item.note && (
                      <p className="mt-1 text-xs text-slate-500">
                        {item.note}
                      </p>
                    )}
                  </div>

                  <span
                    className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                      item.status === "broadcasted"
                        ? "bg-emerald-50 text-emerald-700"
                        : "bg-red-50 text-red-600"
                    }`}
                  >
                    {item.status === "broadcasted"
                      ? "Published"
                      : "Revoked"}
                  </span>
                </div>

                <div className="rounded-xl bg-slate-50 p-3">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Delivery
                  </p>

                  <p className="mt-1 break-words text-xs font-medium text-slate-700">
                    {getDeliverySummary(item.deliveryConfig)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3">
                  <p className="text-[10px] text-slate-400">
                    {formatDate(item.broadcastAt)}
                  </p>

                  {item.status === "broadcasted" && (
                    <button
                      type="button"
                      onClick={() => revokeCode(item.id)}
                      className="rounded-lg border border-red-100 px-3 py-2 text-[10px] font-semibold text-red-600 transition hover:bg-red-50"
                    >
                      Revoke Code
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-slate-100 px-5 py-4 sm:px-6">
          <p className="text-[10px] text-slate-400">
            Page {page} of {totalPages}
          </p>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={page <= 1 || loading}
              onClick={() => loadHistory(page - 1)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 disabled:opacity-40"
            >
              Previous
            </button>

            <button
              type="button"
              disabled={page >= totalPages || loading}
              onClick={() => loadHistory(page + 1)}
              className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
