import { redirect } from "next/navigation";
export const instant = false;
import { getCurrentUser } from "@/lib/auth";
import LogoutButton from "@/components/LogoutButton";
import DeviceHeartbeat from "@/components/DeviceHeartbeat";
import ThemeSwitcher from "@/components/ThemeSwitcher";
import UserNavigation from "@/components/UserNavigation";

export default async function GiftcodeLayout({ children }) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role !== "user") {
    redirect("/admin/dashboard");
  }

  return (
    <>
      <DeviceHeartbeat />
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-xl sm:px-6">
        <div className="mx-auto flex w-full max-w-7xl items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-base font-black tracking-tight text-slate-900 sm:text-lg">
              Giftcode<span className="text-blue-600">Hub</span>
            </h1>
            <p className="mt-0.5 truncate text-[10px] text-slate-500 sm:text-xs">
              Welcome, {user.name}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <ThemeSwitcher />
            <LogoutButton />
          </div>
        </div>
      </header>
      <UserNavigation />
      {children}
    </>
  );
}