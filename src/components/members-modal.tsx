"use client";

import React, { useState } from "react";
import { UserPlus, Trash2, Crown, Loader2, AlertCircle } from "lucide-react";
import type { ProjectMemberDTO, UserSummary } from "@/types/app";
import { getInitials } from "@/lib/utils";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

interface MembersModalProps {
  open: boolean;
  onClose: () => void;
  projectId: string;
  owner: UserSummary;
  members: ProjectMemberDTO[];
  canManage: boolean;
  onMemberAdded: (member: ProjectMemberDTO) => void;
  onMemberRemoved: (userId: string) => void;
}

export function MembersModal({
  open,
  onClose,
  projectId,
  owner,
  members,
  canManage,
  onMemberAdded,
  onMemberRemoved,
}: MembersModalProps) {
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsAdding(true);

    try {
      const res = await fetch(`/api/projects/${projectId}/members`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to add member");
        setIsAdding(false);
        return;
      }

      onMemberAdded(data.member);
      setEmail("");
      toast({
        title: "Member added",
        description: `${data.member.user.email} is now part of this project.`,
        variant: "success",
      });
    } catch {
      setError("Network error while adding member.");
    } finally {
      setIsAdding(false);
    }
  };

  const handleRemoveMember = async (userId: string, memberEmail: string) => {
    setRemovingId(userId);
    try {
      const res = await fetch(
        `/api/projects/${projectId}/members?userId=${encodeURIComponent(userId)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Could not remove member",
          description: data.error || "Operation failed.",
          variant: "error",
        });
        return;
      }

      onMemberRemoved(userId);
      toast({
        title: "Member removed",
        description: `${memberEmail} was removed from the project.`,
        variant: "info",
      });
    } catch {
      toast({
        title: "Network error",
        description: "Failed to remove member.",
        variant: "error",
      });
    } finally {
      setRemovingId(null);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Project Team Members"
      description={
        canManage
          ? "Add registered users by email or manage existing project members."
          : "View the owner and members collaborating on this project."
      }
    >
      {canManage && (
        <form onSubmit={handleAddMember} className="mb-6 space-y-2.5">
          <label
            htmlFor="member-email"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Invite by Registered Email
          </label>
          <div className="flex gap-2">
            <input
              id="member-email"
              type="email"
              required
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError(null);
              }}
              placeholder="colleague@taskflow.io"
              className="flex-1 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
            <button
              type="submit"
              disabled={isAdding}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition"
            >
              {isAdding ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              <span>Add</span>
            </button>
          </div>
          {error && (
            <div className="flex items-center gap-1.5 text-xs text-rose-600">
              <AlertCircle className="h-3.5 w-3.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}
        </form>
      )}

      <div className="space-y-2.5">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Members ({members.length})
        </p>
        <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
          {members.map((m) => {
            const isProjectOwner = m.userId === owner.id;
            return (
              <div
                key={m.id}
                className="flex items-center justify-between gap-3 px-3.5 py-2.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">
                    {getInitials(m.user.name, m.user.email)}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {m.user.name || m.user.email}
                    </p>
                    <p className="truncate text-xs text-slate-500">
                      {m.user.email}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  {isProjectOwner ? (
                    <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-[11px] font-semibold text-blue-700">
                      <Crown className="h-3 w-3" />
                      Owner
                    </span>
                  ) : canManage ? (
                    <button
                      type="button"
                      disabled={removingId === m.userId}
                      onClick={() => handleRemoveMember(m.userId, m.user.email)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                      title="Remove member"
                    >
                      {removingId === m.userId ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Trash2 className="h-4 w-4" />
                      )}
                    </button>
                  ) : (
                    <span className="rounded-full border border-slate-200 bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                      Member
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
