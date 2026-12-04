import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AppShell } from "./AppShell";

export default async function ProtectedAppLayout({
  children,
}: {
  children: ReactNode;
}) {
  let userEmail: string | null = null;
  let userName: string | null = null;

  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      redirect("/login");
    }

    userEmail = user.email ?? null;
    userName =
      typeof user.user_metadata?.full_name === "string"
        ? user.user_metadata.full_name
        : null;
  } catch {
    redirect("/login");
  }

  return (
    <AppShell userEmail={userEmail} userName={userName}>
      {children}
    </AppShell>
  );
}
