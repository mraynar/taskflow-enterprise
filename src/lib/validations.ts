import { z } from "zod";

export const TaskStatusEnum = z.enum(["TODO", "IN_PROGRESS", "DONE"]);
export type TaskStatusType = z.infer<typeof TaskStatusEnum>;

export const TaskPriorityEnum = z.enum(["LOW", "MEDIUM", "HIGH"]);
export type TaskPriorityType = z.infer<typeof TaskPriorityEnum>;

export const RoleEnum = z.enum(["ADMIN", "MEMBER"]);
export type RoleType = z.infer<typeof RoleEnum>;

export const registerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters")
    .max(80, "Name must be at most 80 characters"),
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(100, "Password is too long"),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  password: z.string().min(1, "Password is required"),
});

export const createProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Project name must be at least 2 characters")
    .max(100, "Project name must be at most 100 characters"),
  description: z
    .string()
    .trim()
    .max(1000, "Description must be at most 1000 characters")
    .optional()
    .or(z.literal("")),
});

export const updateProjectSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Project name must be at least 2 characters")
    .max(100, "Project name must be at most 100 characters")
    .optional(),
  description: z
    .string()
    .trim()
    .max(1000, "Description must be at most 1000 characters")
    .optional()
    .nullable(),
});

export const addMemberSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
});

export function getStartOfToday(): Date {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
}

export function isDateTodayOrFuture(dateInput: string | Date): boolean {
  const parsed = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(parsed.getTime())) return false;
  // Normalize parsed date to local calendar day start if YYYY-MM-DD, or compare against start of today UTC/local
  const startOfToday = getStartOfToday();
  // If ISO date-only string like "2026-12-12", parse as local date to avoid UTC offset edge cases
  if (typeof dateInput === "string" && /^\d{4}-\d{2}-\d{2}$/.test(dateInput)) {
    const [y, m, d] = dateInput.split("-").map(Number);
    const localDate = new Date(y, m - 1, d, 0, 0, 0, 0);
    return localDate.getTime() >= startOfToday.getTime();
  }
  return parsed.getTime() >= startOfToday.getTime();
}

export const createTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Task title is required")
    .max(150, "Task title must be at most 150 characters"),
  description: z
    .string()
    .trim()
    .min(1, "Task description is required")
    .max(4000, "Description must be at most 4000 characters"),
  assigneeId: z.string().trim().min(1, "Assignee is required"),
  dueDate: z
    .string()
    .trim()
    .min(1, "Due date is required")
    .refine((val) => !Number.isNaN(new Date(val).getTime()), "Invalid due date")
    .refine((val) => isDateTodayOrFuture(val), "Due date must be today or in the future"),
  priority: TaskPriorityEnum,
});

export const updateTaskSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Task title is required")
    .max(150, "Task title must be at most 150 characters")
    .optional(),
  description: z
    .string()
    .trim()
    .min(1, "Task description is required")
    .max(4000, "Description must be at most 4000 characters")
    .optional(),
  assigneeId: z.string().trim().min(1, "Assignee is required").optional(),
  dueDate: z
    .string()
    .trim()
    .refine((val) => !Number.isNaN(new Date(val).getTime()), "Invalid due date")
    .refine((val) => isDateTodayOrFuture(val), "Due date must be today or in the future")
    .optional(),
  priority: TaskPriorityEnum.optional(),
  status: TaskStatusEnum.optional(),
});

export const updateTaskStatusSchema = z.object({
  status: TaskStatusEnum,
});

export const ALLOWED_TRANSITIONS: Record<TaskStatusType, TaskStatusType[]> = {
  TODO: ["IN_PROGRESS"],
  IN_PROGRESS: ["TODO", "DONE"],
  DONE: ["IN_PROGRESS"],
};

export function isValidStatusTransition(
  current: TaskStatusType,
  next: TaskStatusType
): boolean {
  if (current === next) return true;
  return ALLOWED_TRANSITIONS[current].includes(next);
}

export const STATUS_TRANSITION_ERROR =
  "Invalid status transition: tasks must move sequentially (To Do -> In Progress -> Done)";

export const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2 MB

export const ALLOWED_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);

export const ALLOWED_EXTENSIONS = new Set([".pdf", ".png", ".jpg", ".jpeg", ".docx"]);

export function validateAttachmentFile(file: {
  name: string;
  type: string;
  size: number;
}): { valid: true } | { valid: false; error: string } {
  if (file.size <= 0) {
    return { valid: false, error: "Uploaded file cannot be empty." };
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    return { valid: false, error: "File size exceeds the 2 MB maximum limit." };
  }
  const extIndex = file.name.lastIndexOf(".");
  const ext = extIndex >= 0 ? file.name.slice(extIndex).toLowerCase() : "";
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return {
      valid: false,
      error: "Invalid file extension. Allowed formats: PDF, PNG, JPG, JPEG, DOCX.",
    };
  }
  if (!ALLOWED_MIME_TYPES.has(file.type)) {
    return {
      valid: false,
      error: "Invalid file MIME type. Allowed formats: PDF, PNG, JPG, JPEG, DOCX.",
    };
  }
  return { valid: true };
}

export const MAGIC_BYTE_ERROR =
  "Invalid file content: file signature does not match allowed types (PDF, PNG, JPG, DOCX)";

function startsWithBytes(buf: Uint8Array, signature: number[]): boolean {
  if (buf.length < signature.length) return false;
  for (let i = 0; i < signature.length; i++) {
    if (buf[i] !== signature[i]) return false;
  }
  return true;
}

export function validateMagicBytes(
  buffer: Uint8Array,
  ext: string
): boolean {
  const normalizedExt = ext.toLowerCase();
  if (normalizedExt === ".pdf") {
    // %PDF-
    return startsWithBytes(buffer, [0x25, 0x50, 0x44, 0x46, 0x2d]);
  }
  if (normalizedExt === ".png") {
    // 89 50 4E 47 0D 0A 1A 0A
    return startsWithBytes(buffer, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  }
  if (normalizedExt === ".jpg" || normalizedExt === ".jpeg") {
    // FF D8 FF
    return startsWithBytes(buffer, [0xff, 0xd8, 0xff]);
  }
  if (normalizedExt === ".docx") {
    // ZIP magic bytes: 50 4B 03 04
    return startsWithBytes(buffer, [0x50, 0x4b, 0x03, 0x04]);
  }
  return false;
}

export function validateAttachmentBuffer(
  file: { name: string; type: string; size: number },
  buffer: Uint8Array
): { valid: true } | { valid: false; error: string } {
  const metaResult = validateAttachmentFile(file);
  if (!metaResult.valid) return metaResult;

  const extIndex = file.name.lastIndexOf(".");
  const ext = extIndex >= 0 ? file.name.slice(extIndex).toLowerCase() : "";

  if (!validateMagicBytes(buffer, ext)) {
    return { valid: false, error: MAGIC_BYTE_ERROR };
  }
  return { valid: true };
}
