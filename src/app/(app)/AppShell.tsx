"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Compass,
  HardDrive,
  Lock,
  LogOut,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  User,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useWorkspaceStore } from "@/stores/workspaceStore";
import { CloudConnectCard } from "@/components/photos/CloudConnectCard";
import { Badge, Dialog, ToastViewport, cn, toast } from "@/components/ui";

export function AppShell({
  userEmail,
  userName,
  children,
}: {
  userEmail: string | null;
  userName: string | null;
  children: ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const isSidebarCollapsed = useWorkspaceStore((s) => s.isSidebarCollapsed);
  const toggleSidebar = useWorkspaceStore((s) => s.toggleSidebar);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [cloudModalOpen, setCloudModalOpen] = useState(false);

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      const supabase = createClient();
      await supabase.auth.signOut();
      router.push("/login");
      router.refresh();
    } catch {
      toast({ title: "Could not sign out", variant: "error" });
      setSigningOut(false);
    }
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between p-3.5">
      <div className="space-y-5">
        <div
          className={cn(
            "flex items-center gap-2 px-1",
            isSidebarCollapsed ? "flex-col justify-center" : "justify-between"
          )}
        >
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 font-editorial text-lg font-medium text-[#1F1E1C]"
          >
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-[#C96442] text-xs font-sans font-semibold text-[#FFFFFF]">
              K
            </span>
            {!isSidebarCollapsed ? <span>Koto</span> : null}
          </Link>

          <button
            type="button"
            onClick={toggleSidebar}
            aria-label={
              isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"
            }
            title={isSidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden lg:inline-flex rounded-[8px] p-1.5 text-[#8C887E] hover:bg-[#EFECE3] hover:text-[#1F1E1C] transition-colors"
          >
            {isSidebarCollapsed ? (
              <PanelLeftOpen className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <PanelLeftClose className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>
        </div>

        <nav className="space-y-1" aria-label="Workspace navigation">
          <Link
            href="/dashboard"
            onClick={() => setMobileNavOpen(false)}
            title="All Trips"
            className={cn(
              "flex items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-sm font-medium transition-colors",
              isSidebarCollapsed && "justify-center px-0",
              pathname === "/dashboard"
                ? "bg-[#FFFFFF] text-[#1F1E1C] shadow-[0_1px_2px_rgba(31,30,28,0.04)] border border-[#E8E4DA]"
                : "text-[#5C5952] hover:bg-[#EFECE3] hover:text-[#1F1E1C]"
            )}
          >
            <Compass className="h-4 w-4 shrink-0 text-[#C96442]" strokeWidth={1.5} />
            {!isSidebarCollapsed ? <span>All Trips</span> : null}
          </Link>

          <button
            type="button"
            onClick={() => {
              setMobileNavOpen(false);
              setCloudModalOpen(true);
            }}
            title="Cloud & Storage"
            className={cn(
              "flex w-full items-center gap-2.5 rounded-[10px] px-2.5 py-2 text-sm font-medium text-[#5C5952] transition-colors hover:bg-[#EFECE3] hover:text-[#1F1E1C]",
              isSidebarCollapsed && "justify-center px-0"
            )}
          >
            <HardDrive className="h-4 w-4 shrink-0 text-[#8C887E]" strokeWidth={1.5} />
            {!isSidebarCollapsed ? <span>Cloud &amp; Storage</span> : null}
          </button>
        </nav>
      </div>

      <div className="space-y-3 border-t border-[#E8E4DA] pt-3.5">
        {!isSidebarCollapsed ? (
          <div className="px-1">
            <Badge variant="outline" className="w-full justify-center py-1">
              <Lock className="h-3 w-3 text-[#38664D]" strokeWidth={1.5} />
              <span>Private Workspace</span>
            </Badge>
          </div>
        ) : null}

        <div
          className={cn(
            "flex items-center gap-2 rounded-[10px] bg-[#FFFFFF]/80 border border-[#E8E4DA]",
            isSidebarCollapsed
              ? "flex-col justify-center px-1.5 py-2"
              : "justify-between px-2.5 py-2"
          )}
        >
          <div className="flex min-w-0 items-center gap-2">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#F9EAE4] text-[#B55434]">
              <User className="h-3.5 w-3.5" strokeWidth={1.5} />
            </div>
            {!isSidebarCollapsed ? (
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-[#1F1E1C]">
                  {userName || userEmail || "Traveler"}
                </p>
                {userName && userEmail ? (
                  <p className="truncate text-[11px] text-[#8C887E]">
                    {userEmail}
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            aria-label="Sign out"
            title="Sign out"
            className="rounded-[8px] p-1.5 text-[#8C887E] hover:bg-[#EFECE3] hover:text-[#1F1E1C] transition-colors shrink-0"
          >
            <LogOut className="h-4 w-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#FAF9F5] text-[#1F1E1C]">
      {/* Desktop sidebar rail */}
      <aside
        className={cn(
          "hidden lg:block shrink-0 border-r border-[#E8E4DA] bg-[#F4F2EC] transition-all duration-200",
          isSidebarCollapsed ? "w-[68px]" : "w-[232px]"
        )}
      >
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile header + drawer */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-[#E8E4DA] bg-[#F4F2EC] px-4 py-3 lg:hidden">
          <Link
            href="/dashboard"
            className="flex items-center gap-2 font-editorial text-lg font-medium text-[#1F1E1C]"
          >
            <span className="flex h-7 w-7 items-center justify-center rounded-[8px] bg-[#C96442] text-xs font-sans font-semibold text-[#FFFFFF]">
              K
            </span>
            <span>Koto</span>
          </Link>

          <button
            type="button"
            onClick={() => setMobileNavOpen((prev) => !prev)}
            aria-label="Toggle navigation"
            className="rounded-[10px] p-2 text-[#5C5952] hover:bg-[#EFECE3]"
          >
            {mobileNavOpen ? (
              <X className="h-5 w-5" strokeWidth={1.5} />
            ) : (
              <Menu className="h-5 w-5" strokeWidth={1.5} />
            )}
          </button>
        </header>

        {mobileNavOpen ? (
          <div className="border-b border-[#E8E4DA] bg-[#F4F2EC] lg:hidden">
            {sidebarContent}
          </div>
        ) : null}

        <main className="min-w-0 flex-1">{children}</main>
      </div>

      <Dialog
        open={cloudModalOpen}
        onOpenChange={setCloudModalOpen}
        title="Cloud & Storage"
        description="Connect your personal Google Drive to store trip photos at $0 cost."
      >
        <CloudConnectCard />
      </Dialog>

      <ToastViewport />
    </div>
  );
}
