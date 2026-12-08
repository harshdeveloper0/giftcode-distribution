import { redirect } from "next/navigation";
export const instant = false;
import { getCurrentUser } from "@/lib/auth";
import LogoutButton from "@/components/LogoutButton";
import DeviceHeartbeat from "@/components/DeviceHeartbeat";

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
      <header className="flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4 md:px-8">
        <div>
          <h1 className="text-lg font-bold text-slate-900">
            Giftcode<span className="text-blue-600">Hub</span>
          </h1>

          <p className="mt-1 text-xs text-slate-500">
            Welcome, {user.name}
          </p>
        </div>

        <LogoutButton />
      </header>

      {children}
    </>
  );
}