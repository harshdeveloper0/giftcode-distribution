
"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

export default function RegisterPage() {
  const router = useRouter();

  const [form, setForm] = useState({
    name: "",
    phone: "",
    password: "",
    confirmPassword: "",
  });

  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  function handleChange(e) {
    const { name, value } = e.target;

    setForm((prev) => ({
      ...prev,
      [name]:
        name === "phone"
          ? value.replace(/\D/g, "").slice(0, 10)
          : value,
    }));

    setError("");
  }

  async function handleRegister(e) {
    e.preventDefault();
    setError("");

    if (form.name.trim().length < 2) {
      setError("Please enter your full name.");
      return;
    }

    if (!/^[6-9]\d{9}$/.test(form.phone)) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }

    if (form.password.length < 10 || form.password.length > 128) {
      setError("Password must be between 10 and 128 characters.");
      return;
    }

    if (form.password !== form.confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/auth/register", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ...form,
          name: form.name.trim(),
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Registration failed.");
        return;
      }

      router.replace(data.redirectTo || "/giftcode");
      router.refresh();
    } catch {
      setError("Unable to connect. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  const inputClass =
    "w-full bg-transparent px-4 py-3 text-sm text-slate-900 outline-none placeholder:text-slate-400";

  const labelClass =
    "mb-2 block text-sm font-semibold text-slate-700";

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#f5f8ff] px-4 py-10">

      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-xl shadow-blue-900/5 md:grid-cols-2">

        {/* Left: Registration Form */}
        <div className="flex flex-col justify-center px-6 py-10 sm:px-10 md:px-12">

          {/* Brand */}
          <Link
            href="/register"
            className="mb-8 inline-flex w-fit items-center gap-2"
          >
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-600 text-lg font-bold text-white shadow-lg shadow-blue-600/20">
              G
            </div>

            <span className="text-xl font-bold tracking-tight text-slate-900">
              Giftcode<span className="text-blue-600">Hub</span>
            </span>
          </Link>

          {/* Heading */}
          <div className="mb-7">
            <span className="mb-3 inline-flex rounded-full bg-blue-50 px-3 py-1 text-xs font-semibold text-blue-700">
              CREATE ACCOUNT
            </span>

            <h1 className="text-3xl font-bold tracking-tight text-slate-900">
              Get started today.
            </h1>

            <p className="mt-2 text-sm leading-6 text-slate-500">
              Create your account to access giftcode distributions.
            </p>
          </div>

          {/* Form */}
          <form onSubmit={handleRegister} className="space-y-4">

            {/* Full Name */}
            <div>
              <label className={labelClass}>
                Full Name
              </label>

              <div className="rounded-xl border border-slate-200 bg-slate-50 transition focus-within:border-blue-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-500/10">
                <input
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  minLength={2}
                  maxLength={60}
                  value={form.name}
                  onChange={handleChange}
                  placeholder="Enter your full name"
                  className={inputClass}
                />
              </div>
            </div>

            {/* Phone Number */}
            <div>
              <label className={labelClass}>
                Mobile Number
              </label>

              <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 transition focus-within:border-blue-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-500/10">

                <span className="border-r border-slate-200 px-4 py-3 text-sm font-medium text-slate-500">
                  +91
                </span>

                <input
                  name="phone"
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel-national"
                  required
                  maxLength={10}
                  value={form.phone}
                  onChange={handleChange}
                  placeholder="10-digit mobile number"
                  className={inputClass}
                />
              </div>
            </div>

            {/* Password */}
            <div>
              <label className={labelClass}>
                Password
              </label>

              <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 transition focus-within:border-blue-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-500/10">

                <input
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  minLength={10}
                  maxLength={128}
                  value={form.password}
                  onChange={handleChange}
                  placeholder="Create a strong password"
                  className={inputClass}
                />

                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="px-4 py-3 text-xs font-semibold text-blue-600 hover:text-blue-800"
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>

              <p className="mt-2 text-xs text-slate-400">
                Use at least 10 characters.
              </p>
            </div>

            {/* Confirm Password */}
            <div>
              <label className={labelClass}>
                Confirm Password
              </label>

              <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 transition focus-within:border-blue-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-blue-500/10">

                <input
                  name="confirmPassword"
                  type={showConfirmPassword ? "text" : "password"}
                  autoComplete="new-password"
                  required
                  value={form.confirmPassword}
                  onChange={handleChange}
                  placeholder="Enter password again"
                  className={inputClass}
                />

                <button
                  type="button"
                  onClick={() =>
                    setShowConfirmPassword((value) => !value)
                  }
                  className="px-4 py-3 text-xs font-semibold text-blue-600 hover:text-blue-800"
                >
                  {showConfirmPassword ? "Hide" : "Show"}
                </button>
              </div>
            </div>

            {/* Error */}
            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-red-100 bg-red-50 p-3 text-sm text-red-600">
                <span className="font-bold">!</span>
                <p>{error}</p>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-5 py-3.5 text-sm font-semibold text-white shadow-lg shadow-blue-600/20 transition hover:bg-blue-700 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Creating account..." : "Create Account"}

              {!loading && <span>→</span>}
            </button>

          </form>

          {/* Login Link */}
          <div className="mt-7 border-t border-slate-100 pt-6 text-center">
            <p className="text-sm text-slate-500">
              Already have an account?{" "}
              <Link
                href="/login"
                className="font-bold text-blue-600 transition hover:text-blue-800"
              >
                Sign In
              </Link>
            </p>
          </div>

          <p className="mt-5 text-center text-xs text-slate-400">
            Your account credentials are securely stored.
          </p>
        </div>

        {/* Right: Promotional Panel */}
        <div className="relative hidden overflow-hidden bg-gradient-to-br from-blue-700 via-blue-800 to-indigo-950 p-12 text-white md:flex md:flex-col md:justify-between">

          <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full border border-white/10" />

          <div className="absolute -bottom-32 -left-24 h-80 w-80 rounded-full border border-white/10" />

          <div className="relative">
            <div className="mb-8 inline-flex rounded-xl border border-white/20 bg-white/10 p-3">
              <span className="text-2xl">✦</span>
            </div>

            <h2 className="max-w-sm text-4xl font-bold leading-tight">
              One account.
              <br />
              Endless possibilities.
            </h2>

            <p className="mt-5 max-w-sm text-sm leading-7 text-blue-100">
              Join GiftcodeHub and access your account to stay updated with the latest giftcode distributions.
            </p>
          </div>

          <div className="relative rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm">

            <p className="text-sm font-medium text-blue-100">
              Why join GiftcodeHub?
            </p>

            <div className="mt-5 space-y-4">

              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15">
                  ✓
                </div>

                <div>
                  <p className="text-sm font-semibold">
                    Easy Account Access
                  </p>
                  <p className="mt-1 text-xs text-blue-200">
                    Login using your mobile number.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15">
                  ✓
                </div>

                <div>
                  <p className="text-sm font-semibold">
                    Multiple Device Support
                  </p>
                  <p className="mt-1 text-xs text-blue-200">
                    Access your account across devices.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white/15">
                  ✓
                </div>

                <div>
                  <p className="text-sm font-semibold">
                    Live Giftcode Updates
                  </p>
                  <p className="mt-1 text-xs text-blue-200">
                    Stay connected with distributions.
                  </p>
                </div>
              </div>

            </div>
          </div>

          <p className="relative mt-8 text-xs text-blue-200">
            GiftcodeHub · Member Registration
          </p>
        </div>

      </div>
    </main>
  );
}
