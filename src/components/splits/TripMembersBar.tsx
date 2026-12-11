"use client";

import { useState } from "react";
import { Check, Plus, Trash2, Users } from "lucide-react";
import { Button, Input, Popover, toast } from "@/components/ui";
import type { TripMembersBarProps } from "@/types/contracts";
import type { TripMember } from "@/types/domain";

const EMOJI_OPTIONS = ["✦", "🌿", "🍜", "⛩️", "🗻", "🎒", "🌊", "🍵"];
const COLOR_OPTIONS = [
  "#F9EAE4",
  "#EBF2EE",
  "#EFECE3",
  "#F4EDE4",
  "#EAEAF4",
  "#F5EBF0",
];

export function TripMembersBar({
  tripId,
  members,
  readOnly = false,
  onMembersChanged,
}: TripMembersBarProps) {
  const [addOpen, setAddOpen] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [paymentHandle, setPaymentHandle] = useState("");
  const [avatarEmoji, setAvatarEmoji] = useState("✦");
  const [avatarColor, setAvatarColor] = useState("#F9EAE4");
  const [submitting, setSubmitting] = useState(false);

  const [editingMember, setEditingMember] = useState<TripMember | null>(null);
  const [editName, setEditName] = useState("");
  const [editHandle, setEditHandle] = useState("");
  const [editEmoji, setEditEmoji] = useState("✦");
  const [editColor, setEditColor] = useState("#F9EAE4");

  const activeMembers = members.filter((m) => m.is_active);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = displayName.trim();
    if (!trimmed) return;

    setSubmitting(true);
    try {
      const res = await fetch(`/api/trips/${tripId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          display_name: trimmed,
          payment_handle: paymentHandle.trim() || null,
          avatar_emoji: avatarEmoji,
          avatar_color: avatarColor,
        }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error ?? "Failed to add member");
      }

      toast({ title: `Added ${trimmed} to trip`, variant: "success" });
      setDisplayName("");
      setPaymentHandle("");
      setAddOpen(false);
      onMembersChanged?.();
    } catch (err) {
      toast({
        title: "Could not add member",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const openEdit = (member: TripMember) => {
    if (readOnly) return;
    setEditingMember(member);
    setEditName(member.display_name);
    setEditHandle(member.payment_handle ?? "");
    setEditEmoji(member.avatar_emoji ?? "✦");
    setEditColor(member.avatar_color || "#F9EAE4");
  };

  const handleUpdateMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingMember || !editName.trim()) return;

    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/trips/${tripId}/members/${editingMember.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            display_name: editName.trim(),
            payment_handle: editHandle.trim() || null,
            avatar_emoji: editEmoji,
            avatar_color: editColor,
          }),
        }
      );

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error ?? "Failed to update member");
      }

      toast({ title: "Member updated", variant: "success" });
      setEditingMember(null);
      onMembersChanged?.();
    } catch (err) {
      toast({
        title: "Could not update member",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleRemoveMember = async (member: TripMember) => {
    setSubmitting(true);
    try {
      const res = await fetch(`/api/trips/${tripId}/members/${member.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error ?? "Failed to remove member");
      }

      toast({ title: `Removed ${member.display_name}`, variant: "success" });
      setEditingMember(null);
      onMembersChanged?.();
    } catch (err) {
      toast({
        title: "Could not remove member",
        description: err instanceof Error ? err.message : undefined,
        variant: "error",
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8C887E] mr-0.5">
        <Users className="h-3.5 w-3.5" strokeWidth={1.5} />
        <span>Companions</span>
      </span>

      {activeMembers.map((member) => {
        const isEditing = editingMember?.id === member.id;
        const pill = (
          <button
            type="button"
            onClick={() => openEdit(member)}
            disabled={readOnly}
            title={
              member.payment_handle
                ? `${member.display_name} · ${member.payment_handle}`
                : member.display_name
            }
            className="inline-flex items-center gap-1.5 rounded-full border border-[#DDD8CC] bg-[#FFFFFF] py-1 pl-1 pr-2.5 text-xs font-medium text-[#1F1E1C] transition-colors hover:bg-[#EFECE3] disabled:cursor-default disabled:hover:bg-[#FFFFFF]"
          >
            <span
              className="inline-flex h-5 w-5 items-center justify-center rounded-full text-[11px]"
              style={{ backgroundColor: member.avatar_color || "#F9EAE4" }}
            >
              {member.avatar_emoji || "✦"}
            </span>
            <span>{member.display_name}</span>
          </button>
        );

        if (readOnly) {
          return <span key={member.id}>{pill}</span>;
        }

        return (
          <Popover
            key={member.id}
            open={isEditing}
            onOpenChange={(open) => {
              if (!open) setEditingMember(null);
              else openEdit(member);
            }}
            trigger={pill}
            className="w-72 p-4"
          >
            <form onSubmit={handleUpdateMember} className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#8C887E]">
                Edit Companion
              </p>
              <Input
                label="Name"
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
              />
              <Input
                label="Payment handle (optional)"
                placeholder="upi@bank or @handle"
                value={editHandle}
                onChange={(e) => setEditHandle(e.target.value)}
              />
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[#5C5952]">
                  Badge
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {EMOJI_OPTIONS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => setEditEmoji(emoji)}
                      className={`h-7 w-7 rounded-lg border text-sm transition-colors ${
                        editEmoji === emoji
                          ? "border-[#C96442] bg-[#F9EAE4]"
                          : "border-[#E8E4DA] bg-[#FAF9F5] hover:bg-[#EFECE3]"
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
                <div className="flex gap-1.5 pt-1">
                  {COLOR_OPTIONS.map((color) => (
                    <button
                      key={color}
                      type="button"
                      onClick={() => setEditColor(color)}
                      aria-label={`Select color ${color}`}
                      className={`h-5 w-5 rounded-full border transition-transform ${
                        editColor === color
                          ? "scale-110 border-[#C96442] ring-2 ring-[#F9EAE4]"
                          : "border-[#DDD8CC]"
                      }`}
                      style={{ backgroundColor: color }}
                    />
                  ))}
                </div>
              </div>
              <div className="flex items-center justify-between pt-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => handleRemoveMember(member)}
                  disabled={submitting}
                  className="text-[#A63A26] hover:bg-[#FDF0ED]"
                  iconLeft={<Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />}
                >
                  Remove
                </Button>
                <Button
                  type="submit"
                  size="sm"
                  loading={submitting}
                  iconLeft={<Check className="h-3.5 w-3.5" strokeWidth={1.5} />}
                >
                  Save
                </Button>
              </div>
            </form>
          </Popover>
        );
      })}

      {!readOnly ? (
        <Popover
          open={addOpen}
          onOpenChange={setAddOpen}
          trigger={
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded-full border border-dashed border-[#C9C3B5] bg-[#FAF9F5] px-2.5 py-1 text-xs font-medium text-[#5C5952] transition-colors hover:border-[#C96442] hover:bg-[#F9EAE4] hover:text-[#1F1E1C]"
            >
              <Plus className="h-3.5 w-3.5" strokeWidth={1.5} />
              <span>Add Member</span>
            </button>
          }
          className="w-72 p-4"
        >
          <form onSubmit={handleAddMember} className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#8C887E]">
              Add Trip Companion
            </p>
            <Input
              label="Display Name"
              placeholder="e.g., Aarav"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              autoFocus
              required
            />
            <Input
              label="Payment Handle (optional)"
              placeholder="e.g., aarav@upi or @venmo"
              value={paymentHandle}
              onChange={(e) => setPaymentHandle(e.target.value)}
            />
            <div className="space-y-1.5">
              <span className="block text-xs font-medium text-[#5C5952]">
                Avatar
              </span>
              <div className="flex flex-wrap gap-1.5">
                {EMOJI_OPTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => setAvatarEmoji(emoji)}
                    className={`h-7 w-7 rounded-lg border text-sm transition-colors ${
                      avatarEmoji === emoji
                        ? "border-[#C96442] bg-[#F9EAE4]"
                        : "border-[#E8E4DA] bg-[#FAF9F5] hover:bg-[#EFECE3]"
                    }`}
                  >
                    {emoji}
                  </button>
                ))}
              </div>
              <div className="flex gap-1.5 pt-1">
                {COLOR_OPTIONS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => setAvatarColor(color)}
                    aria-label={`Select color ${color}`}
                    className={`h-5 w-5 rounded-full border transition-transform ${
                      avatarColor === color
                        ? "scale-110 border-[#C96442] ring-2 ring-[#F9EAE4]"
                        : "border-[#DDD8CC]"
                    }`}
                    style={{ backgroundColor: color }}
                  />
                ))}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setAddOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="sm" loading={submitting}>
                Add
              </Button>
            </div>
          </form>
        </Popover>
      ) : null}
    </div>
  );
}
