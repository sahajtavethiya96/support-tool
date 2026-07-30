import type { ReactNode } from "react";
import { AdminSidebar } from "@/components/admin/admin-sidebar";
import { requireAdmin } from "@/lib/authz";
import { getPlatformSettings, resolveBrandName } from "@/lib/settings";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requireAdmin();
  const settings = await getPlatformSettings();

  return (
    <div className="flex h-screen overflow-hidden bg-page">
      <AdminSidebar
        brandName={resolveBrandName(settings.brandName)}
        email={session.email}
      />
      <main className="flex-1 overflow-y-auto p-8">{children}</main>
    </div>
  );
}
