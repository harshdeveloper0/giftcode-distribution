
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth";
import GiftcodeFeed from "@/components/GiftcodeFeed";

export const instant = false;

export default async function GiftcodePage() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  if (user.role !== "user") {
    redirect("/admin/dashboard");
  }

  return <GiftcodeFeed />;
}
