"use client";

import React, { useEffect, useState } from "react";
import {
  Loader2,
  Upload,
  Paperclip,
  Download,
  Trash2,
  AlertCircle,
} from "lucide-react";
import type {
  AttachmentDTO,
  TaskDTO,
  TaskPriorityType,
  UserSummary,
} from "@/types/app";
import { formatBytes } from "@/lib/utils";
import { validateAttachmentFile } from "@/lib/validations";
import { Modal } from "@/components/ui/modal";
import { useToast } from "@/components/ui/toast";

interface TaskModalProps {
  open: boolean;
  onClose: () => void;
  projectId: string;
  assignableUsers: UserSummary[];
  taskToEdit: TaskDTO | null;
  onTaskSaved: (task: TaskDTO, isEdit: boolean) => void;
  onAttachmentDeleted: (taskId: string, attachmentId: string) => void;
}

function getTodayInputValue(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function toDateInputValue(dateVal: string | Date): string {
  const d = typeof dateVal === "string" ? new Date(dateVal) : dateVal;
  if (Number.isNaN(d.getTime())) return getTodayInputValue();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function TaskModal({
  open,
  onClose,
  projectId,
  assignableUsers,
  taskToEdit,
  onTaskSaved,
  onAttachmentDeleted,
}: TaskModalProps) {
  const { toast } = useToast();
  const todayStr = getTodayInputValue();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [assigneeId, setAssigneeId] = useState("");
  const [dueDate, setDueDate] = useState(todayStr);
  const [priority, setPriority] = useState<TaskPriorityType>("MEDIUM");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [attachments, setAttachments] = useState<AttachmentDTO[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingAttId, setDeletingAttId] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSelectedFile(null);
    if (taskToEdit) {
      setTitle(taskToEdit.title);
      setDescription(taskToEdit.description);
      setAssigneeId(taskToEdit.assigneeId);
      setDueDate(toDateInputValue(taskToEdit.dueDate));
      setPriority(taskToEdit.priority);
      setAttachments(taskToEdit.attachments ?? []);
    } else {
      setTitle("");
      setDescription("");
      setAssigneeId(assignableUsers[0]?.id ?? "");
      setDueDate(todayStr);
      setPriority("MEDIUM");
      setAttachments([]);
    }
  }, [open, taskToEdit, assignableUsers, todayStr]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0] ?? null;
    if (!file) {
      setSelectedFile(null);
      return;
    }

    const validation = validateAttachmentFile({
      name: file.name,
      type: file.type,
      size: file.size,
    });
    if (!validation.valid) {
      setError(validation.error);
      setSelectedFile(null);
      e.target.value = "";
      return;
    }

    setSelectedFile(file);
  };

  const handleDeleteExistingAttachment = async (attachmentId: string) => {
    if (!taskToEdit) return;
    setDeletingAttId(attachmentId);
    try {
      const res = await fetch(`/api/attachments/${attachmentId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) {
        toast({
          title: "Could not delete attachment",
          description: data.error || "Permission denied.",
          variant: "error",
        });
        return;
      }
      setAttachments((prev) => prev.filter((a) => a.id !== attachmentId));
      onAttachmentDeleted(taskToEdit.id, attachmentId);
      toast({ title: "Attachment removed", variant: "info" });
    } catch {
      toast({ title: "Network error", variant: "error" });
    } finally {
      setDeletingAttId(null);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.append("title", title.trim());
      formData.append("description", description.trim());
      formData.append("assigneeId", assigneeId);
      formData.append("dueDate", dueDate);
      formData.append("priority", priority);
      if (selectedFile) {
        formData.append("attachment", selectedFile);
      }

      const url = taskToEdit
        ? `/api/tasks/${taskToEdit.id}`
        : `/api/projects/${projectId}/tasks`;
      const method = taskToEdit ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to save task");
        setIsSubmitting(false);
        return;
      }

      onTaskSaved(data.task, Boolean(taskToEdit));
      toast({
        title: taskToEdit ? "Task updated" : "Task created",
        description: `"${data.task.title}" has been saved.`,
        variant: "success",
      });
      onClose();
    } catch {
      setError("Network error while saving task.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={taskToEdit ? "Edit Task" : "Create New Task"}
      description={
        taskToEdit
          ? "Update task details, reassign to a project member, or attach additional files."
          : "Tasks start in To Do and move sequentially through In Progress to Done."
      }
      maxWidthClass="max-w-xl"
    >
      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="task-title"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Title *
          </label>
          <input
            id="task-title"
            type="text"
            required
            maxLength={150}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Implement RBAC API integration tests"
            className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div>
          <label
            htmlFor="task-desc"
            className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
          >
            Description *
          </label>
          <textarea
            id="task-desc"
            required
            rows={3}
            maxLength={4000}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Detailed acceptance criteria and notes..."
            className="w-full rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
          />
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label
              htmlFor="task-assignee"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
            >
              Assignee *
            </label>
            <select
              id="task-assignee"
              required
              value={assigneeId}
              onChange={(e) => setAssigneeId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            >
              {assignableUsers.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name || u.email}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="task-priority"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
            >
              Priority *
            </label>
            <select
              id="task-priority"
              required
              value={priority}
              onChange={(e) => setPriority(e.target.value as TaskPriorityType)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            >
              <option value="LOW">Low</option>
              <option value="MEDIUM">Medium</option>
              <option value="HIGH">High</option>
            </select>
          </div>

          <div>
            <label
              htmlFor="task-due"
              className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600"
            >
              Due Date *
            </label>
            <input
              id="task-due"
              type="date"
              required
              min={todayStr}
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
            />
          </div>
        </div>

        {/* File Attachment Upload */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-slate-600">
            Attachment (Optional: PDF, PNG, JPG, DOCX up to 2 MB)
          </label>
          <label className="flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-4 text-center hover:border-blue-500 hover:bg-blue-50/40 transition">
            <Upload className="mb-1.5 h-5 w-5 text-slate-400" />
            <span className="text-xs font-medium text-slate-700">
              {selectedFile
                ? `${selectedFile.name} (${formatBytes(selectedFile.size)})`
                : "Click to choose a file"}
            </span>
            <span className="mt-0.5 text-[11px] text-slate-500">
              Stored privately on server; authenticated members only
            </span>
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.docx,application/pdf,image/png,image/jpeg,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              onChange={handleFileChange}
              className="hidden"
            />
          </label>
        </div>

        {/* Existing Attachments */}
        {attachments.length > 0 && (
          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Existing Attachments ({attachments.length})
            </p>
            <div className="divide-y divide-slate-100 rounded-lg border border-slate-200">
              {attachments.map((att) => (
                <div
                  key={att.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Paperclip className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span className="truncate font-medium text-slate-800">
                      {att.fileName}
                    </span>
                    <span className="shrink-0 tabular-nums text-slate-500">
                      ({formatBytes(att.sizeBytes)})
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <a
                      href={`/api/attachments/${att.id}`}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 font-medium text-slate-700 hover:border-blue-300 hover:text-blue-700 transition"
                    >
                      <Download className="h-3 w-3" />
                      <span>Download</span>
                    </a>
                    <button
                      type="button"
                      disabled={deletingAttId === att.id}
                      onClick={() => handleDeleteExistingAttachment(att.id)}
                      className="rounded-md p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 transition"
                      title="Delete attachment"
                    >
                      {deletingAttId === att.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition"
          >
            {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>
              {isSubmitting
                ? "Saving..."
                : taskToEdit
                ? "Save Changes"
                : "Create Task"}
            </span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
