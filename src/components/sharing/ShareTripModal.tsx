"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Check,
  Copy,
  Eye,
  Link2,
  Lock,
  Pencil,
  ShieldCheck,
  Trash2,
  Users,
} from "lucide-react";
import type {
  CollaboratorSummary,
  ShareLinkSummary,
  ShareTripModalProps,
} from "@/types/contracts";
import type { SharePermission } from "@/types/domain";
import { Dialog } from "@/components/ui/Dialog";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Badge } from "@/components/ui/Badge";
import { Skeleton } from "@/components/ui/Skeleton";
import { toast } from "@/components/ui/Toast";

export function ShareTripModal({
  tripId,
  tripTitle,
  open,
  onOpenChange,
  isOwner,
}: ShareTripModalProps) {
  const [links, setLinks] = useState<ShareLinkSummary[]>([]);
  const [collaborators, setCollaborators] = useState<CollaboratorSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);

  const [permission, setPermission] = useState<SharePermission>("view");
  const [label, setLabel] = useState("");
  const [expiry, setExpiry] = useState<string>("30");

  const [newShareUrl, setNewShareUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const fetchShareData = useCallback(async () => {
    if (!isOwner || !open) return;
    await Promise.resolve();
    setLoading(true);
    try {
      const res = await fetch(
        `/api/share?tripId=${encodeURIComponent(tripId)}`,
        { cache: "no-store" }
      );
      if (!res.ok) throw new Error("Failed to load share settings");
      const data = (await res.json()) as {
        links?: ShareLinkSummary[];
        shareLinks?: ShareLinkSummary[];
        collaborators?: CollaboratorSummary[];
      };
      setLinks(data.links ?? data.shareLinks ?? []);
      setCollaborators(data.collaborators ?? []);
    } catch {
      toast({
        title: "Could not load share links",
        description: "Please try again in a moment.",
        variant: "error",
      });
    } finally {
      setLoading(false);
    }
  }, [isOwner, open, tripId]);

  useEffect(() => {
    if (!open) return;
    const timer = setTimeout(() => {
      setNewShareUrl(null);
      setCopied(false);
      void fetchShareData();
    }, 0);
    return () => clearTimeout(timer);
  }, [open, fetchShareData]);

  const handleCreateLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOwner) return;
    setCreating(true);
    try {
      const expiresInDays =
        expiry === "never" ? null : Number.parseInt(expiry, 10);

      const res = await fetch("/api/share", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          tripId,
          permission,
          label: label.trim() || null,
          expiresInDays,
        }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error ?? "Failed to create share link");
      }

      const data = (await res.json()) as {
        link?: ShareLinkSummary;
        rawToken?: string;
        token?: string;
        shareUrl?: string;
      };

      const token = data.rawToken ?? data.token;
      const url =
        data.shareUrl ??
        (token && typeof window !== "undefined"
          ? `${window.location.origin}/share/${token}`
          : null);

      if (url) {
        setNewShareUrl(url);
      }
      setLabel("");
      toast({
        title: "Private share link created",
        description: "Copy it now — for security, raw tokens are shown once.",
        variant: "success",
      });
      await fetchShareData();
    } catch (error) {
      toast({
        title: "Could not create link",
        description:
          error instanceof Error ? error.message : "Unexpected error",
        variant: "error",
      });
    } finally {
      setCreating(false);
    }
  };

  const handleRevoke = async (id: string) => {
    try {
      const res = await fetch("/api/share", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, tripId }),
      });
      if (!res.ok) throw new Error("Failed to revoke link");
      setLinks((prev) => prev.filter((item) => item.id !== id));
      toast({ title: "Share link revoked", variant: "success" });
    } catch {
      toast({
        title: "Could not revoke link",
        variant: "error",
      });
    }
  };

  const handleCopy = async () => {
    if (!newShareUrl) return;
    try {
      await navigator.clipboard.writeText(newShareUrl);
      setCopied(true);
      toast({ title: "Link copied to clipboard", variant: "success" });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast({ title: "Copy failed — select the URL manually", variant: "error" });
    }
  };

  const activeLinks = links.filter((l) => !l.revoked_at);

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Share "${tripTitle}"`}
      description="Trips are private by default and hidden from search engines."
      maxWidthClassName="max-w-xl"
    >
      <div className="space-y-5">
        <div className="flex items-center justify-between rounded-[12px] border border-[#E8E4DA] bg-[#F7F5EF] px-3.5 py-2.5">
          <div className="flex items-center gap-2 text-xs font-medium text-[#1F1E1C]">
            <Lock className="h-3.5 w-3.5 text-[#C96442]" strokeWidth={1.5} />
            <span>Private — Only you can access</span>
          </div>
          <Badge variant="outline" className="text-[11px]">
            <ShieldCheck className="h-3 w-3 text-[#38664D]" strokeWidth={1.5} />
            <span>noindex</span>
          </Badge>
        </div>

        {!isOwner ? (
          <p className="rounded-[12px] border border-[#E8E4DA] bg-[#FAF9F5] p-4 text-sm text-[#5C5952]">
            Only the trip owner can create or revoke capability links.
          </p>
        ) : (
          <>
            <form
              onSubmit={handleCreateLink}
              className="space-y-3 rounded-[14px] border border-[#E8E4DA] bg-[#FAF9F5] p-4"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <Select
                  label="Permission"
                  value={permission}
                  onChange={(e) =>
                    setPermission(e.target.value as SharePermission)
                  }
                >
                  <option value="view">Can View (Read-only)</option>
                  <option value="edit">Can Edit (Claimable)</option>
                </Select>

                <Select
                  label="Expiry"
                  value={expiry}
                  onChange={(e) => setExpiry(e.target.value)}
                >
                  <option value="7">7 days</option>
                  <option value="30">30 days</option>
                  <option value="never">Never expires</option>
                </Select>
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
                <Input
                  label="Optional label"
                  placeholder="e.g. Mom & Dad, Travel buddies"
                  value={label}
                  onChange={(e) => setLabel(e.target.value)}
                />
                <Button
                  type="submit"
                  loading={creating}
                  iconLeft={<Link2 className="h-4 w-4" strokeWidth={1.5} />}
                  className="shrink-0"
                >
                  Create Link
                </Button>
              </div>
            </form>

            {newShareUrl ? (
              <div className="rounded-[12px] border border-[#CEE0D5] bg-[#EBF2EE] p-3.5">
                <p className="text-xs font-medium text-[#38664D]">
                  New private link ready — copy now (shown only once):
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={newShareUrl}
                    aria-label="Generated share URL"
                    onClick={(e) => e.currentTarget.select()}
                    className="font-tabular w-full rounded-[8px] border border-[#CEE0D5] bg-[#FFFFFF] px-2.5 py-1.5 text-xs text-[#1F1E1C] focus:outline-none"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={handleCopy}
                    iconLeft={
                      copied ? (
                        <Check className="h-3.5 w-3.5 text-[#38664D]" strokeWidth={1.5} />
                      ) : (
                        <Copy className="h-3.5 w-3.5" strokeWidth={1.5} />
                      )
                    }
                  >
                    {copied ? "Copied" : "Copy URL"}
                  </Button>
                </div>
              </div>
            ) : null}

            <div className="space-y-2">
              <h3 className="text-xs font-medium uppercase tracking-wider text-[#8C887E]">
                Active Capability Links ({activeLinks.length})
              </h3>

              {loading ? (
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  <Skeleton className="h-12 w-full" />
                  <Skeleton className="h-12 w-full" />
                </div>
              ) : activeLinks.length === 0 ? (
                <p className="rounded-[12px] border border-dashed border-[#DDD8CC] px-4 py-4 text-center text-xs text-[#8C887E]">
                  No active share links yet.
                </p>
              ) : (
                <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                  {activeLinks.map((link) => (
                    <div
                      key={link.id}
                      className="flex items-center justify-between gap-3 rounded-[12px] border border-[#E8E4DA] bg-[#FFFFFF] px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge
                            variant={
                              link.permission === "edit" ? "accent" : "subtle"
                            }
                          >
                            {link.permission === "edit" ? (
                              <Pencil className="h-3 w-3" strokeWidth={1.5} />
                            ) : (
                              <Eye className="h-3 w-3" strokeWidth={1.5} />
                            )}
                            <span>
                              {link.permission === "edit"
                                ? "Can Edit"
                                : "Can View"}
                            </span>
                          </Badge>
                          <span className="truncate text-sm font-medium text-[#1F1E1C]">
                            {link.label || "Untitled link"}
                          </span>
                        </div>
                        <p className="mt-1 font-tabular text-[11px] text-[#8C887E]">
                          {link.expires_at
                            ? `Expires ${new Date(link.expires_at).toLocaleDateString()}`
                            : "No expiration"}
                        </p>
                      </div>

                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={() => handleRevoke(link.id)}
                        className="text-[#A63A26] hover:bg-[#FDF0ED] hover:text-[#A63A26]"
                        iconLeft={<Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />}
                      >
                        Revoke
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {collaborators.length > 0 ? (
              <div className="space-y-2 border-t border-[#E8E4DA] pt-4">
                <h3 className="flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-[#8C887E]">
                  <Users className="h-3.5 w-3.5" strokeWidth={1.5} />
                  <span>Collaborators ({collaborators.length})</span>
                </h3>
                <div className="space-y-1.5">
                  {collaborators.map((collab) => (
                    <div
                      key={collab.user_id}
                      className="flex items-center justify-between rounded-[10px] bg-[#F7F5EF] px-3 py-2 text-xs"
                    >
                      <span className="truncate font-medium text-[#1F1E1C]">
                        {collab.full_name || collab.email || collab.user_id}
                      </span>
                      <Badge variant="outline" className="capitalize">
                        {collab.role}
                      </Badge>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </>
        )}
      </div>
    </Dialog>
  );
}
