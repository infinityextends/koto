"use client";

import { Eye, Lock, Pencil, Sparkles } from "lucide-react";
import type { SharedTripBannerProps } from "@/types/contracts";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";

export function SharedTripBanner({
  permission,
  label,
  expiresAt,
  onClaimEdit,
  isClaiming = false,
}: SharedTripBannerProps) {
  const isEdit = permission === "edit";

  return (
    <div className="border-b border-[#E8E4DA] bg-[#F4F2EC] px-4 py-2.5 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 text-xs text-[#5C5952]">
          <Badge variant={isEdit ? "accent" : "subtle"}>
            {isEdit ? (
              <Pencil className="h-3 w-3" strokeWidth={1.5} />
            ) : (
              <Eye className="h-3 w-3" strokeWidth={1.5} />
            )}
            <span>{isEdit ? "Can Edit" : "Read-only View"}</span>
          </Badge>

          <span className="inline-flex items-center gap-1 text-[#5C5952]">
            <Lock className="h-3 w-3 text-[#8C887E]" strokeWidth={1.5} />
            <span>Private shared itinerary</span>
          </span>

          {label ? (
            <span className="text-[#8C887E]">· {label}</span>
          ) : null}

          {expiresAt ? (
            <span className="font-tabular text-[#8C887E]">
              · Expires{" "}
              {new Date(expiresAt).toLocaleDateString("en-US", {
                timeZone: "UTC",
                month: "short",
                day: "numeric",
                year: "numeric",
              })}
            </span>
          ) : null}
        </div>

        {isEdit && onClaimEdit ? (
          <Button
            size="sm"
            onClick={onClaimEdit}
            loading={isClaiming}
            iconLeft={<Sparkles className="h-3.5 w-3.5" strokeWidth={1.5} />}
          >
            Claim Edit Access
          </Button>
        ) : null}
      </div>
    </div>
  );
}
