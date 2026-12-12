export type RoleType = "ADMIN" | "MEMBER";
export type TaskStatusType = "TODO" | "IN_PROGRESS" | "DONE";
export type TaskPriorityType = "LOW" | "MEDIUM" | "HIGH";

export interface UserSummary {
  id: string;
  name: string | null;
  email: string;
  image: string | null;
  role: RoleType;
}

export interface ProjectMemberDTO {
  id: string;
  projectId: string;
  userId: string;
  joinedAt: string | Date;
  user: UserSummary;
}

export interface AttachmentDTO {
  id: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  createdAt: string | Date;
  uploadedById: string;
}

export interface ActivityLogDTO {
  id: string;
  action: string;
  details: string;
  projectId: string;
  taskId: string | null;
  actorId: string;
  createdAt: string | Date;
  actor: {
    id: string;
    name: string | null;
    email: string;
  };
}

export interface TaskDTO {
  id: string;
  title: string;
  description: string;
  status: TaskStatusType;
  priority: TaskPriorityType;
  dueDate: string | Date;
  projectId: string;
  assigneeId: string;
  createdAt: string | Date;
  updatedAt: string | Date;
  assignee: UserSummary;
  attachments: AttachmentDTO[];
}

export interface ProjectSummaryDTO {
  id: string;
  name: string;
  description: string | null;
  ownerId: string;
  createdAt: string | Date;
  updatedAt: string | Date;
  owner: UserSummary;
  members: ProjectMemberDTO[];
  tasks: { id: string; status: TaskStatusType; dueDate: string | Date }[];
}

export interface ProjectDetailDTO {
  id: string;
  name: string;
  description: string | null;
  ownerId: string;
  createdAt: string | Date;
  updatedAt: string | Date;
  owner: UserSummary;
  members: ProjectMemberDTO[];
  tasks: TaskDTO[];
  activityLogs?: ActivityLogDTO[];
}
