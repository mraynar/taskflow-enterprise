"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Plus,
  FolderKanban,
  CheckCircle2,
  Clock,
  CircleDot,
  Users,
  Trash2,
  ArrowRight,
  Loader2,
  Shield,
  Crown,
  UserCheck,
} from "lucide-react";
import type { ProjectSummaryDTO, RoleType } from "@/types/app";
import { cn, formatDate, getInitials } from "@/lib/utils";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

interface DashboardClientProps {
  initialProjects: ProjectSummaryDTO[];
  currentUserId: string;
  currentUserRole: RoleType;
}

export function DashboardClient({
  initialProjects,
  currentUserId,
  currentUserRole,
}: DashboardClientProps) {
  const router = useRouter();
  const { toast } = useToast();

  const [projects, setProjects] = useState<ProjectSummaryDTO[]>(initialProjects);
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const totalTasks = projects.reduce((sum, p) => sum + p.tasks.length, 0);
  const inProgressTasks = projects.reduce(
    (sum, p) => sum + p.tasks.filter((t) => t.status === "IN_PROGRESS").length,
    0
  );
  const doneTasks = projects.reduce(
    (sum, p) => sum + p.tasks.filter((t) => t.status === "DONE").length,
    0
  );

  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);
    try {
      const res = await fetch("/api/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, description }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Could not create project",
          description: data.error || "Please check your inputs.",
          variant: "error",
        });
        setIsCreating(false);
        return;
      }

      setProjects((prev) => [data.project, ...prev]);
      setName("");
      setDescription("");
      setCreateOpen(false);
      toast({
        title: "Project created",
        description: `"${data.project.name}" is ready for tasks.`,
        variant: "success",
      });
      router.refresh();
    } catch {
      toast({
        title: "Network error",
        description: "Failed to create project.",
        variant: "error",
      });
    } finally {
      setIsCreating(false);
    }
  };

  const handleDeleteProject = async (project: ProjectSummaryDTO) => {
    if (
      !window.confirm(
        `Delete "${project.name}"? All tasks and attachments inside will be permanently removed.`
      )
    ) {
      return;
    }

    setDeletingId(project.id);
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Delete failed",
          description: data.error || "Unable to delete project.",
          variant: "error",
        });
        return;
      }

      setProjects((prev) => prev.filter((p) => p.id !== project.id));
      toast({
        title: "Project deleted",
        description: `"${project.name}" has been removed.`,
        variant: "success",
      });
      router.refresh();
    } catch {
      toast({
        title: "Network error",
        description: "Failed to delete project.",
        variant: "error",
      });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Projects Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            {currentUserRole === "ADMIN"
              ? "Admin View: full visibility across all workspace projects and tasks."
              : "Manage projects you own or collaborate on."}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setCreateOpen(true)}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white shadow-xs hover:bg-blue-700 transition"
        >
          <Plus className="h-4 w-4" />
          <span>Create Project</span>
        </button>
      </div>

      {/* Summary Stats */}
      <div className="mb-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 border-t-2 border-t-blue-600 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Projects</span>
            <FolderKanban className="h-4 w-4 text-blue-600" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
            {projects.length}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 border-t-2 border-t-slate-400 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Total Tasks</span>
            <CircleDot className="h-4 w-4 text-slate-500" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
            {totalTasks}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 border-t-2 border-t-amber-500 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>In Progress</span>
            <Clock className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
            {inProgressTasks}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 border-t-2 border-t-emerald-500 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>Completed</span>
            <CheckCircle2 className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-bold tabular-nums text-slate-900">
            {doneTasks}
          </p>
        </div>
      </div>

      {/* Project Grid or Empty State */}
      {projects.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <FolderKanban className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">
            No projects yet
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-slate-600">
            Create your first project to organize tasks on a Kanban board, invite team
            members by email, and attach deliverables.
          </p>
          <button
            type="button"
            onClick={() => setCreateOpen(true)}
            className="mt-6 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition"
          >
            <Plus className="h-4 w-4" />
            <span>Create First Project</span>
          </button>
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {projects.map((project) => {
            const isOwner = project.ownerId === currentUserId;
            const isMember = project.members.some((m) => m.userId === currentUserId);
            const canDelete = isOwner || currentUserRole === "ADMIN";

            const todoCount = project.tasks.filter((t) => t.status === "TODO").length;
            const inProgCount = project.tasks.filter(
              (t) => t.status === "IN_PROGRESS"
            ).length;
            const doneCount = project.tasks.filter((t) => t.status === "DONE").length;
            const totalProjectTasks = project.tasks.length;
            const completionPct =
              totalProjectTasks > 0
                ? Math.round((doneCount / totalProjectTasks) * 100)
                : 0;
            const nowMs = Date.now();
            const overdueCount = project.tasks.filter(
              (t) =>
                t.status !== "DONE" &&
                new Date(t.dueDate).getTime() < nowMs
            ).length;

            let roleBadge: { label: string; className: string; icon: React.ReactNode };
            if (isOwner) {
              roleBadge = {
                label: "Owner",
                className: "border-blue-200 bg-blue-50 text-blue-700",
                icon: <Crown className="h-3 w-3" />,
              };
            } else if (currentUserRole === "ADMIN" && !isMember) {
              roleBadge = {
                label: "Admin View",
                className: "border-amber-200 bg-amber-50 text-amber-800",
                icon: <Shield className="h-3 w-3" />,
              };
            } else {
              roleBadge = {
                label: "Member",
                className: "border-emerald-200 bg-emerald-50 text-emerald-700",
                icon: <UserCheck className="h-3 w-3" />,
              };
            }

            return (
              <div
                key={project.id}
                className="group flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 shadow-xs hover:border-blue-300 hover:shadow-sm transition"
              >
                <div>
                  <div className="mb-3 flex items-start justify-between gap-2">
                    <span
                      className={cn(
                        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                        roleBadge.className
                      )}
                    >
                      {roleBadge.icon}
                      {roleBadge.label}
                    </span>

                    {canDelete && (
                      <button
                        type="button"
                        disabled={deletingId === project.id}
                        onClick={() => handleDeleteProject(project)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                        title="Delete Project"
                      >
                        {deletingId === project.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                      </button>
                    )}
                  </div>

                  <Link href={`/projects/${project.id}`} className="block">
                    <h2 className="text-base font-semibold text-slate-900 group-hover:text-blue-700 transition">
                      {project.name}
                    </h2>
                  </Link>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                    {project.description || "No description provided."}
                  </p>

                  {/* Task Status Counters */}
                  <div className="mt-4 grid grid-cols-3 gap-2 rounded-lg border border-slate-100 bg-slate-50 p-2.5 text-center">
                    <div>
                      <p className="text-[11px] font-medium text-slate-500">
                        To Do
                      </p>
                      <p className="text-sm font-bold tabular-nums text-slate-900">
                        {todoCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-amber-700">
                        In Progress
                      </p>
                      <p className="text-sm font-bold tabular-nums text-slate-900">
                        {inProgCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-[11px] font-medium text-emerald-700">
                        Done
                      </p>
                      <p className="text-sm font-bold tabular-nums text-slate-900">
                        {doneCount}
                      </p>
                    </div>
                  </div>

                  {/* Completion Progress & Overdue Analytics */}
                  <div className="mt-3.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-medium text-slate-500 tabular-nums">
                        Completion ({doneCount}/{totalProjectTasks})
                      </span>
                      <div className="flex items-center gap-2">
                        {overdueCount > 0 && (
                          <span className="rounded-full bg-rose-50 border border-rose-200 px-2 py-0.5 text-[10px] font-semibold tabular-nums text-rose-700">
                            {overdueCount} Overdue
                          </span>
                        )}
                        <span className="font-bold tabular-nums text-slate-800">
                          {completionPct}%
                        </span>
                      </div>
                    </div>
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full bg-blue-600 transition-all duration-300"
                        style={{ width: `${completionPct}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Footer: Members + Open Link */}
                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3.5">
                  <div className="flex items-center gap-2">
                    <div className="flex -space-x-1.5">
                      {project.members.slice(0, 4).map((m) => (
                        <div
                          key={m.id}
                          title={`${m.user.name ?? m.user.email} (${m.user.email})`}
                          className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-blue-600 text-[10px] font-semibold text-white"
                        >
                          {getInitials(m.user.name, m.user.email)}
                        </div>
                      ))}
                      {project.members.length > 4 && (
                        <div className="flex h-6 w-6 items-center justify-center rounded-full border-2 border-white bg-slate-200 text-[10px] font-semibold text-slate-700">
                          +{project.members.length - 4}
                        </div>
                      )}
                    </div>
                    <span className="flex items-center gap-1 text-xs tabular-nums text-slate-500">
                      <Users className="h-3.5 w-3.5" />
                      {project.members.length}
                    </span>
                  </div>

                  <Link
                    href={`/projects/${project.id}`}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                  >
                    <span>Open Board</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>

                <div className="mt-2 text-[11px] tabular-nums text-slate-500">
                  Updated {formatDate(project.updatedAt)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Project Modal */}
      <Modal
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Create New Project"
        description="You will be assigned as the project owner and added as a member automatically."
      >
        <form onSubmit={handleCreateProject} className="space-y-4">
          <div>
            <label
              htmlFor="project-name"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
            >
              Project Name *
            </label>
            <input
              id="project-name"
              type="text"
              required
              minLength={2}
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Q1 Product Launch"
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div>
            <label
              htmlFor="project-desc"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
            >
              Description
            </label>
            <textarea
              id="project-desc"
              rows={3}
              maxLength={1000}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Briefly describe the project goals and scope..."
              className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition"
            >
              {isCreating && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>{isCreating ? "Creating..." : "Create Project"}</span>
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
