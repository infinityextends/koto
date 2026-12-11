"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CheckCircle2,
  Cloud,
  ExternalLink,
  HardDrive,
  RefreshCw,
  ShieldAlert,
  Unplug,
} from "lucide-react";
import { Badge, Button, Card, toast } from "@/components/ui";
import type { CloudConnectCardProps, CloudConnectionSummary } from "@/types/contracts";

function formatBytes(bytes: number | null | undefined): string {
  if (bytes === null || bytes === undefined || !Number.isFinite(bytes)) return "—";
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, idx);
  return `${value >= 10 || idx === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[idx]}`;
}

export function CloudConnectCard({
  status: initialStatus,
  onStatusChanged,
}: CloudConnectCardProps) {
  const [status, setStatus] = useState<CloudConnectionSummary | null>(
    initialStatus ?? null
  );
  const [loading, setLoading] = useState(!initialStatus);
  const [verifying, setVerifying] = useState(false);
  const [disconnecting, setDisconnecting] = useState(false);

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/cloud/google/status");
      if (res.ok) {
        const data = (await res.json()) as CloudConnectionSummary;
        setStatus(data);
      }
    } catch {
      // Keep current state quietly
    } finally {
      setLoading(false);
    }
  }, []);

  const [prevInitialStatus, setPrevInitialStatus] = useState(initialStatus);
  if (initialStatus !== prevInitialStatus) {
    setPrevInitialStatus(initialStatus);
    setStatus(initialStatus ?? null);
    setLoading(false);
  }

  useEffect(() => {
    if (initialStatus !== undefined) return;
    let cancelled = false;
    fetch("/api/cloud/google/status")
      .then(async (res) => {
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as CloudConnectionSummary;
        if (!cancelled) {
          setStatus(data);
        }
      })
      .catch(() => {
        // Keep current state quietly
      })
      .finally(() => {
        if (!cancelled) {
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [initialStatus]);

  const handleConnect = () => {
    const returnTo =
      typeof window !== "undefined"
        ? `${window.location.pathname}${window.location.search}`
        : "/dashboard";
    // Full browser navigation required for 302 redirect to Google OAuth
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(
      `/api/cloud/google/connect?returnTo=${encodeURIComponent(returnTo)}`
    );
  };

  const handleVerify = async () => {
    setVerifying(true);
    try {
      const res = await fetch("/api/cloud/google/verify", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        toast({
          variant: "error",
          title: "Verification failed",
          description: data.error ?? "Please reconnect your Google Drive.",
        });
        await fetchStatus();
        return;
      }
      setStatus(data as CloudConnectionSummary);
      toast({
        variant: "success",
        title: "Google Drive verified",
        description: "Storage quota and root folder are healthy.",
      });
      onStatusChanged?.();
    } catch {
      toast({
        variant: "error",
        title: "Could not verify Drive connection",
      });
    } finally {
      setVerifying(false);
    }
  };

  const handleDisconnect = async () => {
    setDisconnecting(true);
    try {
      const res = await fetch("/api/cloud/google/disconnect", { method: "DELETE" });
      if (!res.ok) {
        toast({ variant: "error", title: "Failed to disconnect Google Drive" });
        return;
      }
      toast({
        variant: "default",
        title: "Google Drive disconnected",
        description: "Your existing Drive folders and photos remain untouched in Drive.",
      });
      await fetchStatus();
      onStatusChanged?.();
    } catch {
      toast({ variant: "error", title: "Failed to disconnect Google Drive" });
    } finally {
      setDisconnecting(false);
    }
  };

  if (loading) {
    return (
      <Card className="p-5">
        <div className="flex items-center gap-3 text-sm text-[#5C5952]">
          <Cloud className="h-4 w-4 animate-pulse text-[#8C887E]" strokeWidth={1.5} />
          <span>Checking Google Drive connection…</span>
        </div>
      </Card>
    );
  }

  if (status && !status.configured) {
    return (
      <Card className="p-5">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] border border-[#E8E4DA] bg-[#F7F5EF] text-[#5C5952]">
            <HardDrive className="h-4 w-4" strokeWidth={1.5} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-editorial text-lg font-medium text-[#1F1E1C]">
                Personal Google Drive Vault
              </h3>
              <Badge variant="outline">Setup Required</Badge>
            </div>
            <p className="mt-1 text-sm text-[#5C5952] leading-relaxed">
              Configure Google Drive OAuth in{" "}
              <code className="rounded bg-[#F7F5EF] px-1.5 py-0.5 font-mono text-xs text-[#1F1E1C]">
                .env.local
              </code>{" "}
              to store trip photos in your own Drive at $0/month. Trips, Members, and
              Splitwise work normally without it.
            </p>
            <div className="mt-3 rounded-[12px] border border-[#E8E4DA] bg-[#F7F5EF] p-3 font-mono text-xs text-[#5C5952] space-y-1">
              <div>GOOGLE_CLIENT_ID=…</div>
              <div>GOOGLE_CLIENT_SECRET=…</div>
              <div>CLOUD_TOKEN_ENCRYPTION_KEY=&lt;64-hex-chars&gt;</div>
            </div>
          </div>
        </div>
      </Card>
    );
  }

  const isConnected = Boolean(status?.connected);
  const needsReauth = status?.status === "needs_reauth";
  const usedBytes = status?.storageUsedBytes ?? 0;
  const limitBytes = status?.storageLimitBytes ?? 0;
  const quotaPercent =
    limitBytes > 0 ? Math.min(100, Math.round((usedBytes / limitBytes) * 100)) : 0;

  return (
    <Card className="p-5">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] border border-[#E8E4DA] bg-[#F7F5EF] text-[#C96442]">
              <HardDrive className="h-5 w-5" strokeWidth={1.5} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-editorial text-lg font-medium text-[#1F1E1C]">
                  Google Drive Photo Vault
                </h3>
                {isConnected ? (
                  needsReauth ? (
                    <Badge variant="accent">
                      <ShieldAlert className="h-3 w-3" strokeWidth={1.5} />
                      Needs Reauth
                    </Badge>
                  ) : (
                    <Badge className="bg-[#EBF4EC] text-[#2F663A] border-[#CCE2CE]">
                      <CheckCircle2 className="h-3 w-3" strokeWidth={1.5} />
                      Verified
                    </Badge>
                  )
                ) : (
                  <Badge variant="subtle">Not Connected</Badge>
                )}
              </div>
              <p className="mt-0.5 text-xs text-[#5C5952]">
                {isConnected && status?.accountEmail
                  ? `Connected as ${status.accountEmail}${
                      status.accountName ? ` (${status.accountName})` : ""
                    }`
                  : "Photos upload straight to your personal Google Drive under Koto Trips/."}
              </p>
            </div>
          </div>

          {!isConnected ? (
            <Button onClick={handleConnect} size="sm" iconLeft={<Cloud className="h-4 w-4" strokeWidth={1.5} />}>
              Connect Google Drive
            </Button>
          ) : null}
        </div>

        {isConnected ? (
          <>
            <div className="rounded-[12px] border border-[#E8E4DA] bg-[#F7F5EF] p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-[#5C5952]">Drive Storage Quota</span>
                <span className="font-mono tabular-nums text-[#1F1E1C]">
                  {formatBytes(status?.storageUsedBytes)} /{" "}
                  {formatBytes(status?.storageLimitBytes)}
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-[#E8E4DA]">
                <div
                  className="h-full rounded-full bg-[#C96442] transition-all duration-300"
                  style={{ width: `${quotaPercent}%` }}
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {needsReauth ? (
                <Button onClick={handleConnect} size="sm">
                  Reconnect Drive
                </Button>
              ) : (
                <Button
                  variant="secondary"
                  size="sm"
                  loading={verifying}
                  onClick={handleVerify}
                  iconLeft={<RefreshCw className="h-3.5 w-3.5" strokeWidth={1.5} />}
                >
                  Verify Connection
                </Button>
              )}

              {status?.rootFolderUrl ? (
                <a
                  href={status.rootFolderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 items-center gap-1.5 rounded-[10px] border border-[#DDD8CC] bg-[#FFFFFF] px-3 text-xs font-medium text-[#1F1E1C] transition-colors hover:bg-[#EFECE3]"
                >
                  <ExternalLink className="h-3.5 w-3.5 text-[#5C5952]" strokeWidth={1.5} />
                  Open Koto Folder in Drive
                </a>
              ) : null}

              <Button
                variant="ghost"
                size="sm"
                loading={disconnecting}
                onClick={handleDisconnect}
                iconLeft={<Unplug className="h-3.5 w-3.5" strokeWidth={1.5} />}
                className="ml-auto text-[#8C887E] hover:text-[#A63A26]"
              >
                Disconnect
              </Button>
            </div>
          </>
        ) : null}
      </div>
    </Card>
  );
}
