
"use client";

import { useEffect, useState } from "react";

function formatDate(value) {
  if (!value) return "Never";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Unknown";

  return date.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

function StatusBadge({ active }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
        active
          ? "bg-emerald-50 text-emerald-700"
          : "bg-red-50 text-red-600"
      }`}
    >
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          active ? "bg-emerald-500" : "bg-red-500"
        }`}
      />
      {active ? "Active" : "Inactive"}
    </span>
  );
}

function UserDetailsModal({
  open,
  user,
  loading,
  error,
  updating,
  onClose,
  onToggleStatus,
}) {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-3 backdrop-blur-sm sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-detail-heading"
        className="flex max-h-[92dvh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
      >
        {/* Modal header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-100 px-5 py-4 sm:px-6">
          <div>
            <h2
              id="user-detail-heading"
              className="text-base font-bold text-slate-900"
            >
              User Profile
            </h2>
            <p className="mt-1 text-[11px] text-slate-400">
              Account information and devices
            </p>
          </div>

          <button
            onClick={onClose}
            aria-label="Close user details"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600 transition hover:bg-slate-200"
          >
            ×
          </button>
        </div>

        {/* Modal body */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5 sm:p-6">
          {loading ? (
            <div className="py-12 text-center text-sm text-slate-500">
              Loading user details...
            </div>
          ) : error ? (
            <div className="rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-600">
              {error}
            </div>
          ) : user ? (
            <div className="space-y-6">

              {/* User profile */}
              <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-lg font-bold text-blue-700">
                    {user.name?.charAt(0)?.toUpperCase() || "U"}
                  </div>

                  <div className="min-w-0">
                    <h3 className="truncate text-base font-bold text-slate-900">
                      {user.name}
                    </h3>
                    <p className="mt-1 break-all text-xs text-slate-500">
                      {user.phone}
                    </p>
                    <div className="mt-2">
                      <StatusBadge active={user.isActive} />
                    </div>
                  </div>
                </div>

                <button
                  disabled={updating}
                  onClick={() => onToggleStatus(user)}
                  className={`rounded-xl px-4 py-2.5 text-xs font-semibold transition disabled:opacity-50 ${
                    user.isActive
                      ? "bg-red-50 text-red-600 hover:bg-red-100"
                      : "bg-emerald-50 text-emerald-700 hover:bg-emerald-100"
                  }`}
                >
                  {updating
                    ? "Updating..."
                    : user.isActive
                      ? "Deactivate Account"
                      : "Activate Account"}
                </button>
              </div>

              {/* Account stats */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Registered On
                  </p>
                  <p className="mt-2 text-sm font-semibold text-slate-800">
                    {formatDate(user.createdAt)}
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    Last Login
                  </p>
                  <p className="mt-2 text-sm font-semibold text-slate-800">
                    {formatDate(user.lastLogin)}
                  </p>
                </div>
              </div>

              {/* Devices */}
              <section>
                <div className="mb-3 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Connected Devices
                    </h3>
                    <p className="mt-1 text-[11px] text-slate-400">
                      Registered browsers and device activity
                    </p>
                  </div>

                  <span className="rounded-lg bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700">
                    {user.devices?.length || 0}
                  </span>
                </div>

                {!user.devices?.length ? (
                  <div className="rounded-xl border border-dashed border-slate-200 p-8 text-center">
                    <p className="text-sm font-medium text-slate-600">
                      No registered devices
                    </p>
                    <p className="mt-1 text-xs text-slate-400">
                      Device information will appear here after login.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {user.devices.map((device) => (
                      <div
                        key={device.id}
                        className="rounded-xl border border-slate-200 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <div className="min-w-0">
                            <p className="break-words text-sm font-semibold capitalize text-slate-800">
                              {device.deviceType} · {device.deviceModel}
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                              {device.os} · {device.browser}
                            </p>
                          </div>

                          <span
                            className={`rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                              device.isOnline
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-500"
                            }`}
                          >
                            {device.isOnline ? "Online" : "Offline"}
                          </span>
                        </div>

                        <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-2">
                          {[
                            ["IP Address", device.ipAddress],
                            ["Device Status", device.status],
                            ["First Login", formatDate(device.firstLoginAt)],
                            ["Last Active", formatDate(device.lastSeenAt)],
                          ].map(([label, value]) => (
                            <div key={label} className="min-w-0">
                              <p className="text-[10px] text-slate-400">
                                {label}
                              </p>
                              <p className="mt-1 break-all text-xs font-medium text-slate-700">
                                {value || "Unknown"}
                              </p>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}

export default function UserManagement() {
  const [users, setUsers] = useState([]);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);

  const [pagination, setPagination] = useState({
    page: 1,
    total: 0,
    totalPages: 1,
  });

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [refreshKey, setRefreshKey] = useState(0);

  const [selectedUser, setSelectedUser] = useState(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [updatingId, setUpdatingId] = useState(null);

  // Load users
  useEffect(() => {
    const controller = new AbortController();

    async function loadUsers() {
      setLoading(true);
      setError("");

      try {
        const params = new URLSearchParams({
          page: String(page),
          search,
        });

        const response = await fetch(
          `/api/admin/users?${params.toString()}`,
          {
            cache: "no-store",
            signal: controller.signal,
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data.message || "Unable to load users.");
        }

        setUsers(data.users || []);
        setPagination(data.pagination || {
          page: 1,
          total: 0,
          totalPages: 1,
        });
      } catch (err) {
        if (err.name !== "AbortError") {
          setError(err.message);
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    loadUsers();

    return () => controller.abort();
  }, [page, search, refreshKey]);

  // User details
  async function openUserDetails(id) {
    setModalOpen(true);
    setSelectedUser(null);
    setDetailLoading(true);
    setDetailError("");

    try {
      const response = await fetch(`/api/admin/users/${id}`, {
        cache: "no-store",
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to load user.");
      }

      setSelectedUser(data.user);
    } catch (err) {
      setDetailError(err.message);
    } finally {
      setDetailLoading(false);
    }
  }

  // Account activation / deactivation
  async function toggleUserStatus(user) {
    const nextStatus = !user.isActive;

    const confirmed = window.confirm(
      nextStatus
        ? `Activate ${user.name}'s account?`
        : `Deactivate ${user.name}'s account? All active sessions will be revoked.`
    );

    if (!confirmed) return;

    setUpdatingId(user.id);

    try {
      const response = await fetch(`/api/admin/users/${user.id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          isActive: nextStatus,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || "Unable to update account.");
      }

      setUsers((previous) =>
        previous.map((item) =>
          item.id === user.id
            ? {
                ...item,
                isActive: nextStatus,
                onlineDevices: 0,
              }
            : item
        )
      );

      setSelectedUser((previous) =>
        previous
          ? {
              ...previous,
              isActive: nextStatus,
              devices: previous.devices.map((device) => ({
                ...device,
                isOnline: false,
              })),
            }
          : previous
      );

      setRefreshKey((value) => value + 1);
    } catch (err) {
      window.alert(err.message);
    } finally {
      setUpdatingId(null);
    }
  }

  function handleSearch(event) {
    event.preventDefault();
    setPage(1);
    setSearch(searchInput.trim());
  }

  const activeOnPage = users.filter((user) => user.isActive).length;

  return (
    <div className="mx-auto w-full max-w-[1500px] space-y-7">

      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-blue-600">
            Account Administration
          </p>

          <h1 className="mt-2 text-2xl font-bold tracking-tight text-slate-900">
            User Management
          </h1>

          <p className="mt-1 text-sm text-slate-500">
            Manage registered users, account access and activity.
          </p>
        </div>

        <button
          onClick={() => setRefreshKey((value) => value + 1)}
          disabled={loading}
          className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-50 disabled:opacity-50"
        >
          ↻ Refresh Users
        </button>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">
            Total Registered Users
          </p>
          <p className="mt-3 text-3xl font-bold text-slate-900">
            {pagination.total.toLocaleString("en-IN")}
          </p>
          <p className="mt-2 text-[10px] text-slate-400">
            Across all account records
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-sm">
          <p className="text-xs font-medium text-slate-500">
            Active Users on This Page
          </p>
          <p className="mt-3 text-3xl font-bold text-emerald-700">
            {loading ? "—" : activeOnPage}
          </p>
          <p className="mt-2 text-[10px] text-slate-400">
            Enabled accounts in current results
          </p>
        </div>
      </div>

      {/* Search */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-sm">
        <form
          onSubmit={handleSearch}
          className="flex min-w-0 flex-col gap-3 sm:flex-row"
        >
          <div className="relative min-w-0 flex-1">
            <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-400">
              ⌕
            </span>

            <input
              type="search"
              value={searchInput}
              onChange={(event) =>
                setSearchInput(event.target.value)
              }
              placeholder="Search by user name or phone number..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-3 pl-11 pr-4 text-sm outline-none transition focus:border-blue-500 focus:bg-white focus:ring-4 focus:ring-blue-500/10"
            />
          </div>

          <button
            type="submit"
            className="rounded-xl bg-blue-600 px-6 py-3 text-xs font-semibold text-white shadow-sm shadow-blue-600/20 transition hover:bg-blue-700"
          >
            Search Users
          </button>
        </form>
      </div>

      {error && (
        <div className="rounded-xl border border-red-100 bg-red-50 p-4 text-sm text-red-600">
          {error}
        </div>
      )}

      {/* Users list */}
      <section className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-sm">
        <div className="flex flex-col justify-between gap-2 border-b border-slate-100 px-5 py-5 sm:flex-row sm:items-center sm:px-6">
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Registered Accounts
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              View and manage user profiles
            </p>
          </div>

          <span className="text-xs font-medium text-slate-500">
            {pagination.total.toLocaleString("en-IN")} accounts found
          </span>
        </div>

        {loading ? (
          <div className="p-12 text-center text-sm text-slate-500">
            Loading users...
          </div>
        ) : users.length === 0 ? (
          <div className="p-12 text-center">
            <p className="text-sm font-semibold text-slate-700">
              No users found
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Try a different name or phone number.
            </p>
          </div>
        ) : (
          <>
            {/* Mobile cards */}
            <div className="space-y-3 p-4 md:hidden">
              {users.map((user) => (
                <article
                  key={user.id}
                  className="rounded-xl border border-slate-200 p-4"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-sm font-bold text-blue-700">
                        {user.name?.charAt(0)?.toUpperCase() || "U"}
                      </div>

                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-slate-900">
                          {user.name}
                        </p>
                        <p className="mt-1 break-all text-xs text-slate-400">
                          {user.phone}
                        </p>
                      </div>
                    </div>

                    <StatusBadge active={user.isActive} />
                  </div>

                  <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-3">
                    <div>
                      <p className="text-[10px] text-slate-400">
                        Devices Online
                      </p>
                      <p className="mt-1 text-xs font-semibold text-slate-800">
                        {user.onlineDevices} / {user.totalDevices}
                      </p>
                    </div>

                    <div>
                      <p className="text-[10px] text-slate-400">
                        Registered
                      </p>
                      <p className="mt-1 text-xs font-semibold text-slate-800">
                        {formatDate(user.createdAt)}
                      </p>
                    </div>
                  </div>

                  <button
                    onClick={() => openUserDetails(user.id)}
                    className="mt-4 w-full rounded-lg border border-slate-200 py-2.5 text-xs font-semibold text-blue-700 transition hover:bg-blue-50"
                  >
                    View User Details →
                  </button>
                </article>
              ))}
            </div>

            {/* Desktop table */}
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[850px] text-left text-sm">
                <thead className="bg-slate-50/80 text-[10px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-6 py-4 font-semibold">User</th>
                    <th className="px-6 py-4 font-semibold">Account Status</th>
                    <th className="px-6 py-4 font-semibold">Devices</th>
                    <th className="px-6 py-4 font-semibold">Last Login</th>
                    <th className="px-6 py-4 font-semibold">Registered</th>
                    <th className="px-6 py-4 text-right font-semibold">Action</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100">
                  {users.map((user) => (
                    <tr
                      key={user.id}
                      className="transition hover:bg-slate-50/70"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-sm font-bold text-blue-700">
                            {user.name?.charAt(0)?.toUpperCase() || "U"}
                          </div>

                          <div className="min-w-0">
                            <p className="font-semibold text-slate-800">
                              {user.name}
                            </p>
                            <p className="mt-1 text-xs text-slate-400">
                              {user.phone}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="px-6 py-4">
                        <StatusBadge active={user.isActive} />
                      </td>

                      <td className="px-6 py-4">
                        <p className="text-xs font-semibold text-slate-700">
                          {user.onlineDevices} online
                        </p>
                        <p className="mt-1 text-[10px] text-slate-400">
                          {user.totalDevices} total devices
                        </p>
                      </td>

                      <td className="px-6 py-4 text-xs text-slate-500">
                        {formatDate(user.lastLogin)}
                      </td>

                      <td className="px-6 py-4 text-xs text-slate-500">
                        {formatDate(user.createdAt)}
                      </td>

                      <td className="px-6 py-4 text-right">
                        <button
                          onClick={() => openUserDetails(user.id)}
                          className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 transition hover:border-blue-200 hover:bg-blue-50 hover:text-blue-700"
                        >
                          View Details
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* Pagination */}
        <div className="flex flex-col justify-between gap-3 border-t border-slate-100 px-5 py-4 sm:flex-row sm:items-center sm:px-6">
          <p className="text-[11px] text-slate-400">
            Page {pagination.page} of {pagination.totalPages}
          </p>

          <div className="flex gap-2">
            <button
              disabled={page <= 1 || loading}
              onClick={() =>
                setPage((value) => Math.max(1, value - 1))
              }
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              ← Previous
            </button>

            <button
              disabled={page >= pagination.totalPages || loading}
              onClick={() =>
                setPage((value) =>
                  Math.min(pagination.totalPages, value + 1)
                )
              }
              className="rounded-lg border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next →
            </button>
          </div>
        </div>
      </section>

      {/* Details modal */}
      <UserDetailsModal
        open={modalOpen}
        user={selectedUser}
        loading={detailLoading}
        error={detailError}
        updating={Boolean(updatingId)}
        onClose={() => {
          setModalOpen(false);
          setSelectedUser(null);
          setDetailError("");
        }}
        onToggleStatus={toggleUserStatus}
      />
    </div>
  );
}
