import React from "react";
import { requireSuperAdmin } from "@/lib/auth/session";
import { AppShell } from "@/components/layout/app-shell";

export const dynamic = "force-dynamic";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  // Strictly enforces role === 'super_admin' on the server.
  // Unauthorized users are redirected to /dashboard.
  const session = await requireSuperAdmin();

  return <AppShell session={session}>{children}</AppShell>;
}
