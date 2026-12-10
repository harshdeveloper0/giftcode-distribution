import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth";
import MiniBrowser from "@/components/MiniBrowser";

export const instant = false;

export default async function BrowserPage() {
  const user = await getCurrentUser();

  if (!user) redirect("/login");
  if (user.role !== "user") redirect("/admin/dashboard");

  return <MiniBrowser />;
}
