
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth";
import AdminSidebar from "@/components/AdminSidebar";
import DeviceHeartbeat from "@/components/DeviceHeartbeat";
import LogoutButton from "@/components/LogoutButton";
import ThemeSwitcher from "@/components/ThemeSwitcher";

export const instant = false;

export default async function AdminLayout({ children }) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role !== "admin") {
    redirect("/giftcode");
  }

  const initial = user.name?.trim()?.charAt(0)?.toUpperCase() || "A";

  return (
    <>
      <DeviceHeartbeat />

      <div className="app-shell min-h-dvh w-full bg-[#f5f7fb] md:flex">
        <AdminSidebar />

        <div className="min-w-0 flex-1">
          {/* Topbar */}
          <header className="sticky top-0 z-30 flex h-[68px] items-center justify-between border-b border-slate-200/80 bg-white/95 px-4 backdrop-blur-xl sm:px-6 lg:px-8">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.15em] text-slate-400">
                Workspace
              </p>
              <p className="mt-0.5 text-sm font-semibold text-slate-800">
                Administration Panel
              </p>
            </div>

            <div className="flex items-center gap-2 sm:gap-4">
              <ThemeSwitcher />
              <div className="hidden items-center gap-3 sm:flex">
                <div className="flex h-9 w-9 items-center justify-center rounded-full bg-blue-50 text-sm font-bold text-blue-700">
                  {initial}
                </div>

                <div className="hidden lg:block">
                  <p className="text-xs font-semibold text-slate-800">
                    {user.name}
                  </p>
                  <p className="text-[10px] text-slate-400">
                    Administrator
                  </p>
                </div>
              </div>

              <LogoutButton />
            </div>
          </header>

          {/* Page content */}
          <main className="w-full min-w-0 p-4 sm:p-6 lg:p-8">
            {children}
          </main>
        </div>
      </div>
    </>
  );
}
