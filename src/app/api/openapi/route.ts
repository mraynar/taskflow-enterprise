import { NextResponse } from "next/server";

export const openApiSpec = {
  openapi: "3.0.3",
  info: {
    title: "TaskFlow Enterprise | Team Project & Task Management API",
    version: "1.0.0",
    description:
      "Production REST API for TaskFlow Enterprise Project & Task Management System with server-side RBAC, sequential task workflows, private magic-byte-verified attachments, and immutable activity audit logs.",
  },
  servers: [{ url: "/", description: "Current Origin" }],
  tags: [
    { name: "Auth", description: "User registration & Auth.js v5 session endpoints" },
    { name: "Projects", description: "Project CRUD & overview" },
    { name: "Members", description: "Project team membership management" },
    { name: "Tasks", description: "Task CRUD & sequential status workflow" },
    { name: "Attachments", description: "Private file upload & authenticated download" },
    { name: "Activity", description: "Immutable project & task audit trail" },
    { name: "Admin", description: "Admin-only user & role management" },
  ],
  paths: {
    "/api/register": {
      post: {
        tags: ["Auth"],
        summary: "Register a new MEMBER account",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              example: {
                name: "New Member",
                email: "member@taskflow.io",
                password: "Password123!",
              },
            },
          },
        },
        responses: {
          "201": { description: "Member account created" },
          "400": { description: "Zod validation error" },
          "409": { description: "Email already registered" },
        },
      },
    },
    "/api/projects": {
      get: {
        tags: ["Projects"],
        summary: "List authorized projects (ADMIN sees all; MEMBER sees owned/joined)",
        responses: {
          "200": { description: "Array of projects with task counts & members" },
          "401": { description: "Unauthorized" },
        },
      },
      post: {
        tags: ["Projects"],
        summary: "Create a new project (auto-assigns owner & project_member)",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              example: {
                name: "API Security Hardening",
                description: "Implement magic-byte validation and activity audit logs.",
              },
            },
          },
        },
        responses: {
          "201": { description: "Project created" },
          "400": { description: "Validation error" },
          "401": { description: "Unauthorized" },
        },
      },
    },
    "/api/projects/{projectId}": {
      get: {
        tags: ["Projects"],
        summary: "Get project details, tasks, members, and activity logs",
        parameters: [
          { name: "projectId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Project detail payload" },
          "401": { description: "Unauthorized" },
          "403": { description: "Forbidden (not a project member)" },
          "404": { description: "Project not found" },
        },
      },
      patch: {
        tags: ["Projects"],
        summary: "Update project metadata (Owner or ADMIN only)",
        parameters: [
          { name: "projectId", in: "path", required: true, schema: { type: "string" } },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              example: { name: "Updated Project Name", description: "Updated scope" },
            },
          },
        },
        responses: {
          "200": { description: "Project updated" },
          "403": { description: "Forbidden (Owner or Admin required)" },
        },
      },
      delete: {
        tags: ["Projects"],
        summary: "Delete project and clean up stored attachments (Owner or ADMIN only)",
        parameters: [
          { name: "projectId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Project deleted" },
          "403": { description: "Forbidden (Owner or Admin required)" },
        },
      },
    },
    "/api/projects/{projectId}/members": {
      post: {
        tags: ["Members"],
        summary: "Invite member by registered email (Owner or ADMIN only)",
        parameters: [
          { name: "projectId", in: "path", required: true, schema: { type: "string" } },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              example: { email: "budi@taskflow.io" },
            },
          },
        },
        responses: {
          "201": { description: "Member added" },
          "403": { description: "Forbidden" },
          "404": { description: "Email not registered" },
          "409": { description: "User already a member" },
        },
      },
      delete: {
        tags: ["Members"],
        summary: "Remove member from project (Owner or ADMIN only)",
        parameters: [
          { name: "projectId", in: "path", required: true, schema: { type: "string" } },
          { name: "userId", in: "query", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Member removed" },
          "400": { description: "Cannot remove project owner" },
          "403": { description: "Forbidden" },
        },
      },
    },
    "/api/projects/{projectId}/activities": {
      get: {
        tags: ["Activity"],
        summary: "Fetch chronological audit log for a project",
        parameters: [
          { name: "projectId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Latest 50 ActivityLog records" },
          "403": { description: "Forbidden" },
        },
      },
    },
    "/api/projects/{projectId}/tasks": {
      get: {
        tags: ["Tasks"],
        summary: "List tasks in a project with optional filters",
        parameters: [
          { name: "projectId", in: "path", required: true, schema: { type: "string" } },
          { name: "status", in: "query", required: false, schema: { type: "string" } },
          { name: "assigneeId", in: "query", required: false, schema: { type: "string" } },
          { name: "q", in: "query", required: false, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Filtered task list" },
          "403": { description: "Forbidden" },
        },
      },
      post: {
        tags: ["Tasks"],
        summary: "Create a task (supports JSON or multipart/form-data with attachment)",
        parameters: [
          { name: "projectId", in: "path", required: true, schema: { type: "string" } },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              example: {
                title: "Verify OpenAPI Explorer",
                description: "Test interactive API requests against live session.",
                assigneeId: "user-id",
                dueDate: "2026-12-30",
                priority: "HIGH",
              },
            },
          },
        },
        responses: {
          "201": { description: "Task created in TODO status" },
          "400": { description: "Validation error (past date, non-member assignee, or invalid file signature)" },
          "403": { description: "Forbidden" },
        },
      },
    },
    "/api/tasks/{taskId}": {
      patch: {
        tags: ["Tasks"],
        summary: "Update task fields or sequential status",
        parameters: [
          { name: "taskId", in: "path", required: true, schema: { type: "string" } },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              example: { priority: "HIGH", status: "IN_PROGRESS" },
            },
          },
        },
        responses: {
          "200": { description: "Task updated" },
          "400": { description: "Invalid status transition or field error" },
          "403": { description: "Forbidden" },
        },
      },
      delete: {
        tags: ["Tasks"],
        summary: "Delete task and clean up physical attachment files",
        parameters: [
          { name: "taskId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Task deleted" },
          "403": { description: "Forbidden" },
        },
      },
    },
    "/api/tasks/{taskId}/status": {
      patch: {
        tags: ["Tasks"],
        summary: "Transition task status sequentially (TODO <-> IN_PROGRESS <-> DONE)",
        parameters: [
          { name: "taskId", in: "path", required: true, schema: { type: "string" } },
        ],
        requestBody: {
          required: true,
          content: {
            "application/json": {
              example: { status: "IN_PROGRESS" },
            },
          },
        },
        responses: {
          "200": { description: "Status transitioned" },
          "400": { description: "Invalid status transition (e.g. TODO -> DONE blocked)" },
          "403": { description: "Forbidden" },
        },
      },
    },
    "/api/attachments/{attachmentId}": {
      get: {
        tags: ["Attachments"],
        summary: "Download private attachment (Project Member/Owner/ADMIN only)",
        parameters: [
          { name: "attachmentId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Binary file stream with Content-Disposition" },
          "401": { description: "Unauthorized" },
          "403": { description: "Forbidden" },
          "404": { description: "Attachment not found" },
        },
      },
      delete: {
        tags: ["Attachments"],
        summary: "Delete attachment from DB and disk (Uploader/Owner/ADMIN)",
        parameters: [
          { name: "attachmentId", in: "path", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "Attachment deleted" },
          "403": { description: "Forbidden" },
        },
      },
    },
    "/api/admin/users": {
      get: {
        tags: ["Admin"],
        summary: "List all users with project/task counts (ADMIN only)",
        responses: {
          "200": { description: "Array of users" },
          "403": { description: "Forbidden (ADMIN only)" },
        },
      },
      patch: {
        tags: ["Admin"],
        summary: "Promote or demote user role (ADMIN only; blocks self-demotion)",
        requestBody: {
          required: true,
          content: {
            "application/json": {
              example: { userId: "user-id", role: "ADMIN" },
            },
          },
        },
        responses: {
          "200": { description: "User role updated" },
          "400": { description: "Self-demotion blocked" },
          "403": { description: "Forbidden (ADMIN only)" },
        },
      },
      delete: {
        tags: ["Admin"],
        summary: "Delete user account (ADMIN only; blocks self-deletion)",
        parameters: [
          { name: "userId", in: "query", required: true, schema: { type: "string" } },
        ],
        responses: {
          "200": { description: "User deleted" },
          "400": { description: "Self-deletion blocked" },
          "403": { description: "Forbidden (ADMIN only)" },
        },
      },
    },
  },
};

export async function GET() {
  return NextResponse.json(openApiSpec);
}
