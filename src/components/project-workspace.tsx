"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Plus,
  Users,
  Search,
  LayoutGrid,
  Table as TableIcon,
  Calendar,
  Paperclip,
  Pencil,
  Trash2,
  ArrowRight,
  Loader2,
  Download,
  FolderOpen,
  History,
  ChevronDown,
  ChevronUp,
  GripVertical,
  AlertTriangle,
  Clock,
  Circle,
  CircleDot,
  CheckCircle2,
} from "lucide-react";
import type {
  ActivityLogDTO,
  ProjectDetailDTO,
  ProjectMemberDTO,
  RoleType,
  TaskDTO,
  TaskPriorityType,
  TaskStatusType,
  UserSummary,
} from "@/types/app";
import { cn, formatDate, getInitials } from "@/lib/utils";
import {
  isValidStatusTransition,
  STATUS_TRANSITION_ERROR,
} from "@/lib/validations";
import { MembersModal } from "@/components/members-modal";
import { TaskModal } from "@/components/task-modal";
import { useToast } from "@/components/ui/toast";

interface ProjectWorkspaceProps {
  initialProject: ProjectDetailDTO;
  currentUserId: string;
  currentUserRole: RoleType;
}

const COLUMNS: {
  status: TaskStatusType;
  label: string;
  badgeClass: string;
}[] = [
  {
    status: "TODO",
    label: "To Do",
    badgeClass: "border border-slate-200 bg-white text-slate-600",
  },
  {
    status: "IN_PROGRESS",
    label: "In Progress",
    badgeClass: "border border-slate-200 bg-white text-slate-700",
  },
  {
    status: "DONE",
    label: "Done",
    badgeClass: "border border-slate-200 bg-white text-slate-700",
  },
];

function ColumnStatusIcon({ status }: { status: TaskStatusType }) {
  if (status === "TODO") {
    return <Circle className="h-3.5 w-3.5 text-slate-400" />;
  }
  if (status === "IN_PROGRESS") {
    return <CircleDot className="h-3.5 w-3.5 text-blue-600" />;
  }
  return <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />;
}

const PRIORITY_BADGES: Record<TaskPriorityType, string> = {
  LOW: "bg-slate-50 text-slate-600 border border-slate-200",
  MEDIUM: "bg-slate-50 text-slate-700 border border-slate-200",
  HIGH: "bg-rose-50 text-rose-700 border border-rose-200",
};

const ACTION_BADGE_COLORS: Record<string, string> = {
  PROJECT_CREATED: "border border-blue-200 bg-blue-50 text-blue-700",
  MEMBER_ADDED: "border border-emerald-200 bg-emerald-50 text-emerald-700",
  MEMBER_REMOVED: "border border-rose-200 bg-rose-50 text-rose-700",
  TASK_CREATED: "border border-sky-200 bg-sky-50 text-sky-700",
  TASK_UPDATED: "border border-slate-200 bg-slate-100 text-slate-700",
  STATUS_CHANGED: "border border-amber-200 bg-amber-50 text-amber-800",
  ATTACHMENT_UPLOADED: "border border-blue-200 bg-blue-50 text-blue-700",
  TASK_DELETED: "border border-rose-200 bg-rose-50 text-rose-700",
};

function formatRelativeTime(dateInput: string | Date): string {
  const date = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  const diffSec = Math.floor((Date.now() - date.getTime()) / 1000);
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return formatDate(date);
}

function getDueUrgency(
  dueDateInput: string | Date,
  status: TaskStatusType
): "overdue" | "due_soon" | null {
  if (status === "DONE") return null;
  const dueMs = new Date(dueDateInput).getTime();
  const nowMs = Date.now();
  if (dueMs < nowMs) return "overdue";
  if (dueMs - nowMs <= 48 * 60 * 60 * 1000) return "due_soon";
  return null;
}

export function ProjectWorkspace({
  initialProject,
  currentUserId,
  currentUserRole,
}: ProjectWorkspaceProps) {
  const { toast } = useToast();

  const [project, setProject] = useState<ProjectDetailDTO>(initialProject);
  const [activityLogs, setActivityLogs] = useState<ActivityLogDTO[]>(
    initialProject.activityLogs ?? []
  );
  const [activityOpen, setActivityOpen] = useState(false);

  const [viewMode, setViewMode] = useState<"kanban" | "table">("kanban");
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"ALL" | TaskStatusType>("ALL");
  const [assigneeFilter, setAssigneeFilter] = useState<string>("ALL");

  const [membersOpen, setMembersOpen] = useState(false);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<TaskDTO | null>(null);
  const [transitioningId, setTransitioningId] = useState<string | null>(null);
  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);

  const [draggedTaskId, setDraggedTaskId] = useState<string | null>(null);
  const [dragOverCol, setDragOverCol] = useState<TaskStatusType | null>(null);

  const canManageMembers =
    currentUserRole === "ADMIN" || project.ownerId === currentUserId;

  const refreshActivityLogs = useCallback(async () => {
    try {
      const res = await fetch(`/api/projects/${project.id}/activities`);
      if (res.ok) {
        const data = await res.json();
        setActivityLogs(data.activityLogs ?? []);
      }
    } catch {
      // Non-critical background refresh
    }
  }, [project.id]);

  const totalTasks = project.tasks.length;
  const doneTasks = project.tasks.filter((t) => t.status === "DONE").length;
  const completionPct =
    totalTasks > 0 ? Math.round((doneTasks / totalTasks) * 100) : 0;
  const overdueCount = project.tasks.filter(
    (t) => getDueUrgency(t.dueDate, t.status) === "overdue"
  ).length;

  const assignableUsers = useMemo<UserSummary[]>(() => {
    const map = new Map<string, UserSummary>();
    map.set(project.owner.id, project.owner);
    for (const m of project.members) {
      map.set(m.user.id, m.user);
    }
    return Array.from(map.values());
  }, [project.owner, project.members]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return project.tasks.filter((task) => {
      if (statusFilter !== "ALL" && task.status !== statusFilter) return false;
      if (assigneeFilter !== "ALL" && task.assigneeId !== assigneeFilter)
        return false;
      if (
        q &&
        !task.title.toLowerCase().includes(q) &&
        !task.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [project.tasks, searchQuery, statusFilter, assigneeFilter]);

  const handleTransitionStatus = async (
    task: TaskDTO,
    nextStatus: TaskStatusType
  ) => {
    setTransitioningId(task.id);
    try {
      const res = await fetch(`/api/tasks/${task.id}/status`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Transition blocked",
          description: data.error || "Invalid status transition.",
          variant: "error",
        });
        return;
      }

      setProject((prev) => ({
        ...prev,
        tasks: prev.tasks.map((t) => (t.id === task.id ? data.task : t)),
      }));
      toast({
        title: "Status updated",
        description: `"${task.title}" moved to ${
          nextStatus === "TODO"
            ? "To Do"
            : nextStatus === "IN_PROGRESS"
            ? "In Progress"
            : "Done"
        }.`,
        variant: "success",
      });
      void refreshActivityLogs();
    } catch {
      toast({
        title: "Network error",
        description: "Could not update task status.",
        variant: "error",
      });
    } finally {
      setTransitioningId(null);
    }
  };

  const handleDropOnColumn = async (targetStatus: TaskStatusType) => {
    setDragOverCol(null);
    if (!draggedTaskId) return;

    const draggedTask = project.tasks.find((t) => t.id === draggedTaskId);
    setDraggedTaskId(null);
    if (!draggedTask || draggedTask.status === targetStatus) return;

    if (!isValidStatusTransition(draggedTask.status, targetStatus)) {
      toast({
        title: "Sequential workflow enforced",
        description: STATUS_TRANSITION_ERROR,
        variant: "error",
      });
      return;
    }

    await handleTransitionStatus(draggedTask, targetStatus);
  };

  const handleDeleteTask = async (task: TaskDTO) => {
    if (!window.confirm(`Delete task "${task.title}"?`)) return;
    setDeletingTaskId(task.id);
    try {
      const res = await fetch(`/api/tasks/${task.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Delete failed",
          description: data.error || "Unable to delete task.",
          variant: "error",
        });
        return;
      }

      setProject((prev) => ({
        ...prev,
        tasks: prev.tasks.filter((t) => t.id !== task.id),
      }));
      toast({ title: "Task deleted", variant: "info" });
      void refreshActivityLogs();
    } catch {
      toast({ title: "Network error", variant: "error" });
    } finally {
      setDeletingTaskId(null);
    }
  };

  const handleMemberAdded = (member: ProjectMemberDTO) => {
    setProject((prev) => ({
      ...prev,
      members: [...prev.members, member],
    }));
    void refreshActivityLogs();
  };

  const handleMemberRemoved = (userId: string) => {
    setProject((prev) => ({
      ...prev,
      members: prev.members.filter((m) => m.userId !== userId),
      tasks: prev.tasks.map((t) =>
        t.assigneeId === userId
          ? { ...t, assigneeId: prev.ownerId, assignee: prev.owner }
          : t
      ),
    }));
    void refreshActivityLogs();
  };

  const handleTaskSaved = (savedTask: TaskDTO, isEdit: boolean) => {
    setProject((prev) => ({
      ...prev,
      tasks: isEdit
        ? prev.tasks.map((t) => (t.id === savedTask.id ? savedTask : t))
        : [savedTask, ...prev.tasks],
    }));
    void refreshActivityLogs();
  };

  const handleAttachmentDeleted = (taskId: string, attachmentId: string) => {
    setProject((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) =>
        t.id === taskId
          ? {
              ...t,
              attachments: t.attachments.filter((a) => a.id !== attachmentId),
            }
          : t
      ),
    }));
  };

  const renderTransitionButtons = (task: TaskDTO) => {
    const busy = transitioningId === task.id;
    return (
      <div className="flex flex-wrap items-center gap-1.5">
        {task.status === "TODO" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => handleTransitionStatus(task, "IN_PROGRESS")}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-blue-300 hover:bg-blue-50/50 hover:text-blue-700 disabled:opacity-50 transition"
          >
            {busy ? (
              <Loader2 className="h-3 w-3 animate-spin" />
            ) : (
              <>
                <span>Start Progress</span>
                <ArrowRight className="h-3 w-3" />
              </>
            )}
          </button>
        )}

        {task.status === "IN_PROGRESS" && (
          <>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleTransitionStatus(task, "TODO")}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 transition"
            >
              <ArrowLeft className="h-3 w-3" />
              <span>Move Back</span>
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleTransitionStatus(task, "DONE")}
              className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:border-emerald-300 hover:bg-emerald-50/50 hover:text-emerald-700 disabled:opacity-50 transition"
            >
              {busy ? (
                <Loader2 className="h-3 w-3 animate-spin" />
              ) : (
                <>
                  <span>Mark Done</span>
                  <ArrowRight className="h-3 w-3" />
                </>
              )}
            </button>
          </>
        )}

        {task.status === "DONE" && (
          <button
            type="button"
            disabled={busy}
            onClick={() => handleTransitionStatus(task, "IN_PROGRESS")}
            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50 transition"
          >
            <ArrowLeft className="h-3 w-3" />
            <span>Move Back</span>
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Project Header Card */}
      <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
        <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-500">
          <Link href="/dashboard" className="hover:text-blue-600 transition">
            Projects
          </Link>
          <span>/</span>
          <span className="font-semibold text-slate-800">{project.name}</span>
        </div>

        <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
          <div className="flex-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-xl font-bold tracking-tight text-slate-900">
                {project.name}
              </h1>
              {overdueCount > 0 && (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-rose-700">
                  <AlertTriangle className="h-3 w-3" />
                  {overdueCount} Overdue
                </span>
              )}
            </div>
            {project.description && (
              <p className="mt-1 max-w-2xl text-sm text-slate-600">
                {project.description}
              </p>
            )}

            {/* Header Completion Progress Bar */}
            <div className="mt-3 max-w-sm">
              <div className="mb-1 flex items-center justify-between text-xs tabular-nums">
                <span className="font-medium text-slate-500">
                  Project Progress ({doneTasks}/{totalTasks} Done)
                </span>
                <span className="font-bold text-blue-700">{completionPct}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-blue-600 transition-all duration-300"
                  style={{ width: `${completionPct}%` }}
                />
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setActivityOpen((v) => !v)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 transition"
            >
              <History className="h-4 w-4 text-blue-600" />
              <span className="tabular-nums">Activity Log ({activityLogs.length})</span>
              {activityOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setMembersOpen(true)}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 transition"
            >
              <Users className="h-4 w-4 text-blue-600" />
              <span className="tabular-nums">
                {canManageMembers ? "Manage Members" : "Team"} ({project.members.length})
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setEditingTask(null);
                setTaskModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white shadow-xs hover:bg-blue-700 transition"
            >
              <Plus className="h-4 w-4" />
              <span>New Task</span>
            </button>
          </div>
        </div>
      </div>

      {/* Collapsible Activity Log / Audit Trail */}
      {activityOpen && (
        <div className="mb-6 rounded-xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="mb-3 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-blue-600" />
              <h2 className="text-sm font-bold text-slate-900">
                Project Activity Audit Log
              </h2>
            </div>
            <span className="text-xs tabular-nums text-slate-500">
              Latest {activityLogs.length} events
            </span>
          </div>

          {activityLogs.length === 0 ? (
            <p className="py-4 text-center text-xs text-slate-500">
              No activity recorded yet.
            </p>
          ) : (
            <div className="max-h-64 space-y-2 overflow-y-auto pr-1">
              {activityLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex flex-col gap-1 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={cn(
                        "rounded px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                        ACTION_BADGE_COLORS[log.action] ??
                          "border border-slate-200 bg-white text-slate-700"
                      )}
                    >
                      {log.action.replace(/_/g, " ")}
                    </span>
                    <span className="font-semibold text-slate-900">
                      {log.actor.name || log.actor.email}
                    </span>
                    <span className="text-slate-600">{log.details}</span>
                  </div>
                  <span className="shrink-0 tabular-nums text-[11px] text-slate-500">
                    {formatRelativeTime(log.createdAt)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Search, Filters & View Toggle */}
      <div className="mb-6 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-2.5 sm:flex-row sm:items-center">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search tasks by title or description..."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-4 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as "ALL" | TaskStatusType)
            }
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-600"
          >
            <option value="ALL">All Statuses</option>
            <option value="TODO">To Do</option>
            <option value="IN_PROGRESS">In Progress</option>
            <option value="DONE">Done</option>
          </select>

          <select
            aria-label="Filter by assignee"
            value={assigneeFilter}
            onChange={(e) => setAssigneeFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-blue-600"
          >
            <option value="ALL">All Assignees</option>
            {assignableUsers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name || u.email}
              </option>
            ))}
          </select>
        </div>

        {/* View Toggle */}
        <div className="inline-flex self-start rounded-lg border border-slate-200 bg-slate-100 p-0.5 lg:self-auto">
          <button
            type="button"
            onClick={() => {
              if (viewMode !== "kanban") {
                setViewMode("kanban");
                setSearchQuery("");
                setStatusFilter("ALL");
                setAssigneeFilter("ALL");
              }
            }}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition",
              viewMode === "kanban"
                ? "bg-white text-blue-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            )}
          >
            <LayoutGrid className="h-3.5 w-3.5" />
            <span>Kanban</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (viewMode !== "table") {
                setViewMode("table");
                setSearchQuery("");
                setStatusFilter("ALL");
                setAssigneeFilter("ALL");
              }
            }}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition",
              viewMode === "table"
                ? "bg-white text-blue-700 shadow-xs"
                : "text-slate-600 hover:text-slate-900"
            )}
          >
            <TableIcon className="h-3.5 w-3.5" />
            <span>Table</span>
          </button>
        </div>
      </div>

      {/* Empty State */}
      {filteredTasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
            <FolderOpen className="h-6 w-6" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">
            {project.tasks.length === 0
              ? "No tasks in this project yet"
              : "No tasks match your filters"}
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            {project.tasks.length === 0
              ? "Create your first task to start tracking progress."
              : "Try adjusting your search query, status, or assignee filter."}
          </p>
        </div>
      ) : viewMode === "kanban" ? (
        /* Kanban View with HTML5 Drag-and-Drop */
        <div className="grid gap-5 lg:grid-cols-3">
          {COLUMNS.map((col) => {
            const colTasks = filteredTasks.filter((t) => t.status === col.status);
            const isDropTarget = dragOverCol === col.status;

            return (
              <div
                key={col.status}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (dragOverCol !== col.status) setDragOverCol(col.status);
                }}
                onDragLeave={() => {
                  if (dragOverCol === col.status) setDragOverCol(null);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  void handleDropOnColumn(col.status);
                }}
                className={cn(
                  "flex flex-col rounded-xl border p-4 transition-all",
                  isDropTarget
                    ? "border-blue-500 bg-blue-50/70 ring-2 ring-blue-500/20"
                    : "border-slate-200 bg-slate-100/80"
                )}
              >
                <div className="mb-3.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ColumnStatusIcon status={col.status} />
                    <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-700">
                      {col.label}
                    </h2>
                  </div>
                  <span
                    className={cn(
                      "rounded-md px-2 py-0.5 text-[11px] font-semibold tabular-nums",
                      col.badgeClass
                    )}
                  >
                    {colTasks.length}
                  </span>
                </div>

                <div className="flex flex-col gap-3">
                  {colTasks.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-slate-300 bg-white/60 py-8 text-center text-xs text-slate-500">
                      Drop tasks here or use action buttons
                    </div>
                  ) : (
                    colTasks.map((task) => {
                      const urgency = getDueUrgency(task.dueDate, task.status);
                      return (
                        <div
                          key={task.id}
                          draggable
                          onDragStart={() => setDraggedTaskId(task.id)}
                          onDragEnd={() => {
                            setDraggedTaskId(null);
                            setDragOverCol(null);
                          }}
                          className={cn(
                            "cursor-grab active:cursor-grabbing rounded-lg border border-slate-200 bg-white p-3.5 shadow-xs hover:border-slate-300 hover:shadow-sm transition",
                            draggedTaskId === task.id && "opacity-50 scale-[0.98]"
                          )}
                        >
                          <div className="mb-2 flex items-start justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <GripVertical className="h-3.5 w-3.5 text-slate-300" />
                              <span
                                className={cn(
                                  "rounded px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                                  PRIORITY_BADGES[task.priority]
                                )}
                              >
                                {task.priority}
                              </span>
                              {urgency === "overdue" && (
                                <span className="inline-flex items-center gap-1 rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-rose-700">
                                  <AlertTriangle className="h-2.5 w-2.5" />
                                  Overdue
                                </span>
                              )}
                              {urgency === "due_soon" && (
                                <span className="inline-flex items-center gap-1 rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold uppercase text-amber-800">
                                  <Clock className="h-2.5 w-2.5" />
                                  Due Soon
                                </span>
                              )}
                            </div>

                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingTask(task);
                                  setTaskModalOpen(true);
                                }}
                                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition"
                                title="Edit task"
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                disabled={deletingTaskId === task.id}
                                onClick={() => handleDeleteTask(task)}
                                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                                title="Delete task"
                              >
                                {deletingTaskId === task.id ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                ) : (
                                  <Trash2 className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                          </div>

                          <h3 className="text-sm font-semibold text-slate-900">
                            {task.title}
                          </h3>
                          <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                            {task.description}
                          </p>

                          {/* Attachments */}
                          {task.attachments.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              {task.attachments.map((att) => (
                                <a
                                  key={att.id}
                                  href={`/api/attachments/${att.id}`}
                                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700 transition"
                                  title={`Download ${att.fileName}`}
                                >
                                  <Paperclip className="h-3 w-3" />
                                  <span className="max-w-[120px] truncate">
                                    {att.fileName}
                                  </span>
                                  <Download className="h-2.5 w-2.5 opacity-60" />
                                </a>
                              ))}
                            </div>
                          )}

                          {/* Meta: Assignee & Due Date */}
                          <div className="mt-3.5 flex items-center justify-between border-t border-slate-100 pt-2.5 text-xs">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-[10px] font-semibold text-white">
                                {getInitials(task.assignee.name, task.assignee.email)}
                              </div>
                              <span className="truncate font-medium text-slate-700">
                                {task.assignee.name || task.assignee.email}
                              </span>
                            </div>

                            <div className="flex items-center gap-1 shrink-0 tabular-nums text-slate-500">
                              <Calendar className="h-3.5 w-3.5" />
                              <span>{formatDate(task.dueDate)}</span>
                            </div>
                          </div>

                          {/* Sequential Transition Buttons */}
                          <div className="mt-2.5 border-t border-slate-100 pt-2.5">
                            {renderTransitionButtons(task)}
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        /* Table View */
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-4 py-3.5">Task</th>
                  <th className="px-4 py-3.5">Status</th>
                  <th className="px-4 py-3.5">Priority</th>
                  <th className="px-4 py-3.5">Assignee</th>
                  <th className="px-4 py-3.5">Due Date</th>
                  <th className="px-4 py-3.5">Attachments</th>
                  <th className="px-4 py-3.5">Workflow</th>
                  <th className="px-4 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTasks.map((task) => {
                  const colMeta = COLUMNS.find((c) => c.status === task.status)!;
                  const urgency = getDueUrgency(task.dueDate, task.status);
                  return (
                    <tr key={task.id} className="hover:bg-slate-50/70 transition">
                      <td className="px-4 py-3.5 max-w-xs">
                        <p className="font-semibold text-slate-900">
                          {task.title}
                        </p>
                        <p className="line-clamp-1 text-xs text-slate-500">
                          {task.description}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                            colMeta.badgeClass
                          )}
                        >
                          {colMeta.label}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span
                          className={cn(
                            "rounded px-2 py-0.5 text-[11px] font-bold uppercase",
                            PRIORITY_BADGES[task.priority]
                          )}
                        >
                          {task.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <div className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-[10px] font-semibold text-white">
                            {getInitials(task.assignee.name, task.assignee.email)}
                          </div>
                          <span className="text-xs font-medium text-slate-700">
                            {task.assignee.name || task.assignee.email}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-xs tabular-nums text-slate-600">
                        <div className="flex items-center gap-1.5">
                          <span>{formatDate(task.dueDate)}</span>
                          {urgency === "overdue" && (
                            <span className="rounded border border-rose-200 bg-rose-50 px-1.5 py-0.5 text-[10px] font-bold text-rose-700">
                              Overdue
                            </span>
                          )}
                          {urgency === "due_soon" && (
                            <span className="rounded border border-amber-200 bg-amber-50 px-1.5 py-0.5 text-[10px] font-bold text-amber-800">
                              Due Soon
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3.5">
                        {task.attachments.length === 0 ? (
                          <span className="text-xs text-slate-400">-</span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {task.attachments.map((att) => (
                              <a
                                key={att.id}
                                href={`/api/attachments/${att.id}`}
                                className="inline-flex items-center gap-1 rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-blue-700 hover:bg-blue-50"
                              >
                                <Paperclip className="h-3 w-3" />
                                <span className="max-w-[90px] truncate">
                                  {att.fileName}
                                </span>
                              </a>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {renderTransitionButtons(task)}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingTask(task);
                              setTaskModalOpen(true);
                            }}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            title="Edit task"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            disabled={deletingTaskId === task.id}
                            onClick={() => handleDeleteTask(task)}
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            title="Delete task"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modals */}
      <MembersModal
        open={membersOpen}
        onClose={() => setMembersOpen(false)}
        projectId={project.id}
        owner={project.owner}
        members={project.members}
        canManage={canManageMembers}
        onMemberAdded={handleMemberAdded}
        onMemberRemoved={handleMemberRemoved}
      />

      <TaskModal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        projectId={project.id}
        assignableUsers={assignableUsers}
        taskToEdit={editingTask}
        onTaskSaved={handleTaskSaved}
        onAttachmentDeleted={handleAttachmentDeleted}
      />
    </div>
  );
}
