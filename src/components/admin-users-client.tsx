"use client";

import React, { useState } from "react";
import { ShieldCheck, Trash2, Loader2, Users } from "lucide-react";
import type { RoleType } from "@/types/app";
import { cn, formatDate, getInitials } from "@/lib/utils";
import { useToast } from "@/components/ui/toast";

export interface AdminUserRow {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  role: RoleType;
  createdAt: string | Date;
  _count: {
    ownedProjects: number;
    memberships: number;
    assignedTasks: number;
  };
}

interface AdminUsersClientProps {
  initialUsers: AdminUserRow[];
  currentUserId: string;
}

export function AdminUsersClient({
  initialUsers,
  currentUserId,
}: AdminUsersClientProps) {
  const { toast } = useToast();
  const [users, setUsers] = useState<AdminUserRow[]>(initialUsers);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleRoleChange = async (userId: string, nextRole: RoleType) => {
    setUpdatingId(userId);
    try {
      const res = await fetch("/api/admin/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, role: nextRole }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Role update failed",
          description: data.error || "Unable to update user role.",
          variant: "error",
        });
        return;
      }

      setUsers((prev) =>
        prev.map((u) => (u.id === userId ? { ...u, role: data.user.role } : u))
      );
      toast({
        title: "Role updated",
        description: `${data.user.email} is now ${data.user.role}.`,
        variant: "success",
      });
    } catch {
      toast({
        title: "Network error",
        description: "Failed to update role.",
        variant: "error",
      });
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDeleteUser = async (user: AdminUserRow) => {
    if (
      !window.confirm(
        `Permanently delete user "${user.email}"? Projects they own and tasks assigned to them will also be removed.`
      )
    ) {
      return;
    }

    setDeletingId(user.id);
    try {
      const res = await fetch(
        `/api/admin/users?userId=${encodeURIComponent(user.id)}`,
        { method: "DELETE" }
      );
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Delete failed",
          description: data.error || "Unable to delete user.",
          variant: "error",
        });
        return;
      }

      setUsers((prev) => prev.filter((u) => u.id !== user.id));
      toast({
        title: "User deleted",
        description: `${user.email} has been removed from the system.`,
        variant: "info",
      });
    } catch {
      toast({
        title: "Network error",
        description: "Failed to delete user.",
        variant: "error",
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-7 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl font-bold tracking-tight text-slate-900">
              User Management
            </h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 text-xs font-semibold text-blue-700">
              <ShieldCheck className="h-3.5 w-3.5" />
              Admin Only
            </span>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Manage workspace accounts, promote or demote roles, and remove inactive users.
          </p>
        </div>

        <div className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold tabular-nums text-slate-700 shadow-xs">
          <Users className="h-4 w-4 text-blue-600" />
          <span>{users.length} Total Users</span>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">User</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Owned Projects</th>
                <th className="px-5 py-3.5">Memberships</th>
                <th className="px-5 py-3.5">Assigned Tasks</th>
                <th className="px-5 py-3.5">Joined</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => {
                const isSelf = u.id === currentUserId;
                return (
                  <tr key={u.id} className="hover:bg-slate-50/70 transition">
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-semibold text-white">
                          {getInitials(u.name, u.email)}
                        </div>
                        <div>
                          <p className="font-semibold text-slate-900">
                            {u.name || "Unnamed User"}{" "}
                            {isSelf && (
                              <span className="ml-1 rounded border border-blue-200 bg-blue-50 px-1.5 py-0.5 text-[10px] font-semibold text-blue-700">
                                You
                              </span>
                            )}
                          </p>
                          <p className="text-xs text-slate-500">{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <select
                        aria-label={`Role for ${u.email}`}
                        disabled={isSelf || updatingId === u.id}
                        value={u.role}
                        onChange={(e) =>
                          handleRoleChange(u.id, e.target.value as RoleType)
                        }
                        className={cn(
                          "rounded-lg border px-2.5 py-1 text-xs font-semibold outline-none disabled:cursor-not-allowed disabled:opacity-60",
                          u.role === "ADMIN"
                            ? "border-blue-200 bg-blue-50 text-blue-700"
                            : "border-slate-200 bg-slate-50 text-slate-700"
                        )}
                      >
                        <option value="MEMBER">MEMBER</option>
                        <option value="ADMIN">ADMIN</option>
                      </select>
                    </td>
                    <td className="px-5 py-3.5 tabular-nums text-slate-700">
                      {u._count.ownedProjects}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums text-slate-700">
                      {u._count.memberships}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums text-slate-700">
                      {u._count.assignedTasks}
                    </td>
                    <td className="px-5 py-3.5 text-xs tabular-nums text-slate-500">
                      {formatDate(u.createdAt)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        disabled={isSelf || deletingId === u.id}
                        onClick={() => handleDeleteUser(u)}
                        title={
                          isSelf
                            ? "You cannot delete your own account"
                            : "Delete user"
                        }
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:cursor-not-allowed disabled:opacity-30 transition"
                      >
                        {deletingId === u.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
