import path from "node:path";
import fs from "node:fs/promises";
import { PrismaClient, Role, TaskPriority, TaskStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function futureDate(daysFromNow: number): Date {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  date.setHours(17, 0, 0, 0);
  return date;
}

async function main() {
  console.log("Seeding TaskFlow Enterprise database...");

  const passwordHash = await bcrypt.hash("Password123!", 10);

  // 1. Upsert Users (1 Admin, 2 Members)
  const admin = await prisma.user.upsert({
    where: { email: "admin@taskflow.io" },
    update: {
      name: "System Admin",
      role: Role.ADMIN,
      password: passwordHash,
    },
    create: {
      email: "admin@taskflow.io",
      name: "System Admin",
      role: Role.ADMIN,
      password: passwordHash,
    },
  });

  const raynar = await prisma.user.upsert({
    where: { email: "raynar@taskflow.io" },
    update: {
      name: "Muhammad Raynar Hammam",
      role: Role.MEMBER,
      password: passwordHash,
    },
    create: {
      email: "raynar@taskflow.io",
      name: "Muhammad Raynar Hammam",
      role: Role.MEMBER,
      password: passwordHash,
    },
  });

  const budi = await prisma.user.upsert({
    where: { email: "budi@taskflow.io" },
    update: {
      name: "Budi Santoso",
      role: Role.MEMBER,
      password: passwordHash,
    },
    create: {
      email: "budi@taskflow.io",
      name: "Budi Santoso",
      role: Role.MEMBER,
      password: passwordHash,
    },
  });

  // 2. Upsert 2 Projects with distinct owners & cross-assigned members
  const projectAlpha = await prisma.project.upsert({
    where: { id: "seed-project-alpha" },
    update: {
      name: "Enterprise Core Portal Revamp",
      description:
        "Modernizing the enterprise internal portal with role-based access control, Kanban workflows, and secure document sharing.",
      ownerId: raynar.id,
    },
    create: {
      id: "seed-project-alpha",
      name: "Enterprise Core Portal Revamp",
      description:
        "Modernizing the enterprise internal portal with role-based access control, Kanban workflows, and secure document sharing.",
      ownerId: raynar.id,
    },
  });

  const projectBeta = await prisma.project.upsert({
    where: { id: "seed-project-beta" },
    update: {
      name: "Cloud Infrastructure Migration",
      description:
        "Migrating core microservices to containerized PostgreSQL clusters with automated CI/CD verification and security audits.",
      ownerId: budi.id,
    },
    create: {
      id: "seed-project-beta",
      name: "Cloud Infrastructure Migration",
      description:
        "Migrating core microservices to containerized PostgreSQL clusters with automated CI/CD verification and security audits.",
      ownerId: budi.id,
    },
  });

  // 3. Upsert Project Memberships (owners + cross-assigned members)
  const memberships = [
    { projectId: projectAlpha.id, userId: raynar.id },
    { projectId: projectAlpha.id, userId: budi.id },
    { projectId: projectAlpha.id, userId: admin.id },
    { projectId: projectBeta.id, userId: budi.id },
    { projectId: projectBeta.id, userId: raynar.id },
  ];

  for (const m of memberships) {
    await prisma.projectMember.upsert({
      where: {
        projectId_userId: {
          projectId: m.projectId,
          userId: m.userId,
        },
      },
      update: {},
      create: {
        projectId: m.projectId,
        userId: m.userId,
      },
    });
  }

  // 4. Upsert Tasks across TODO, IN_PROGRESS, and DONE with varied priorities & future due dates
  const tasks = [
    {
      id: "seed-task-1",
      title: "Design PostgreSQL ERD & Prisma Schema",
      description:
        "Define relational tables for users, accounts, projects, project_members, tasks, and attachments with strict foreign keys and composite indexes.",
      status: TaskStatus.DONE,
      priority: TaskPriority.HIGH,
      dueDate: futureDate(3),
      projectId: projectAlpha.id,
      assigneeId: raynar.id,
    },
    {
      id: "seed-task-2",
      title: "Implement Auth.js v5 Credentials & OAuth",
      description:
        "Configure Google, GitHub, and Credentials providers with bcrypt password hashing and httpOnly JWT session cookies.",
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
      dueDate: futureDate(5),
      projectId: projectAlpha.id,
      assigneeId: budi.id,
    },
    {
      id: "seed-task-3",
      title: "Build Interactive Kanban Board & Table Toggle",
      description:
        "Create 3-column Kanban board with sequential status transition buttons, real-time search, and assignee/status filters.",
      status: TaskStatus.TODO,
      priority: TaskPriority.MEDIUM,
      dueDate: futureDate(8),
      projectId: projectAlpha.id,
      assigneeId: raynar.id,
    },
    {
      id: "seed-task-4",
      title: "Add Private File Upload & Authenticated Download",
      description:
        "Validate PDF, PNG, JPG, and DOCX attachments up to 2MB and store outside public/ with membership-checked download streaming.",
      status: TaskStatus.TODO,
      priority: TaskPriority.LOW,
      dueDate: futureDate(12),
      projectId: projectAlpha.id,
      assigneeId: admin.id,
    },
    {
      id: "seed-task-5",
      title: "Provision Staging PostgreSQL Cluster",
      description:
        "Set up managed PostgreSQL 16 instance with automated daily backups and connection pooling.",
      status: TaskStatus.DONE,
      priority: TaskPriority.MEDIUM,
      dueDate: futureDate(4),
      projectId: projectBeta.id,
      assigneeId: budi.id,
    },
    {
      id: "seed-task-6",
      title: "Configure Zero-Downtime Rolling Deployments",
      description:
        "Update container health checks and readiness probes for Next.js production server.",
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
      dueDate: futureDate(7),
      projectId: projectBeta.id,
      assigneeId: raynar.id,
    },
    {
      id: "seed-task-7",
      title: "Run RBAC Penetration & Endpoint Audit",
      description:
        "Verify 401/403 enforcement across all member, project, task, attachment, and admin endpoints.",
      status: TaskStatus.TODO,
      priority: TaskPriority.HIGH,
      dueDate: futureDate(10),
      projectId: projectBeta.id,
      assigneeId: budi.id,
    },
  ];

  for (const t of tasks) {
    await prisma.task.upsert({
      where: { id: t.id },
      update: {
        title: t.title,
        description: t.description,
        status: t.status,
        priority: t.priority,
        dueDate: t.dueDate,
        projectId: t.projectId,
        assigneeId: t.assigneeId,
      },
      create: t,
    });
  }

  // 5. Generate real sample PDF file & upsert Attachment on seed-task-1
  const uploadDir = path.resolve(process.cwd(), "storage", "uploads");
  await fs.mkdir(uploadDir, { recursive: true });
  const samplePdfFileName = "seed-architecture-spec.pdf";
  const samplePdfPath = path.join(uploadDir, samplePdfFileName);
  const minimalPdfContent = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length 68 >> stream
BT /F1 14 Tf 72 720 Td (TaskFlow Enterprise - Architecture Specification v1.0) Tj ET
endstream endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000241 00000 n 
0000000359 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
427
%%EOF
`;
  await fs.writeFile(samplePdfPath, minimalPdfContent, "utf8");
  const pdfStats = await fs.stat(samplePdfPath);

  await prisma.attachment.upsert({
    where: { id: "seed-attachment-1" },
    update: {
      fileName: "TaskFlow-Architecture-Spec.pdf",
      storedPath: samplePdfFileName,
      mimeType: "application/pdf",
      sizeBytes: pdfStats.size,
      taskId: "seed-task-1",
      uploadedById: raynar.id,
    },
    create: {
      id: "seed-attachment-1",
      fileName: "TaskFlow-Architecture-Spec.pdf",
      storedPath: samplePdfFileName,
      mimeType: "application/pdf",
      sizeBytes: pdfStats.size,
      taskId: "seed-task-1",
      uploadedById: raynar.id,
    },
  });

  // 6. Seed initial ActivityLog entries (idempotent)
  const seedLogs = [
    {
      id: "seed-log-1",
      action: "PROJECT_CREATED",
      details: `Created project "${projectAlpha.name}"`,
      projectId: projectAlpha.id,
      taskId: null,
      actorId: raynar.id,
    },
    {
      id: "seed-log-2",
      action: "MEMBER_ADDED",
      details: `Added ${budi.name} to the project`,
      projectId: projectAlpha.id,
      taskId: null,
      actorId: raynar.id,
    },
    {
      id: "seed-log-3",
      action: "TASK_CREATED",
      details: `Created task "Design PostgreSQL ERD & Prisma Schema" (Priority: HIGH)`,
      projectId: projectAlpha.id,
      taskId: "seed-task-1",
      actorId: raynar.id,
    },
    {
      id: "seed-log-4",
      action: "ATTACHMENT_UPLOADED",
      details: `Uploaded "TaskFlow-Architecture-Spec.pdf" to "Design PostgreSQL ERD & Prisma Schema"`,
      projectId: projectAlpha.id,
      taskId: "seed-task-1",
      actorId: raynar.id,
    },
    {
      id: "seed-log-5",
      action: "STATUS_CHANGED",
      details: `Moved "Design PostgreSQL ERD & Prisma Schema" from In Progress to Done`,
      projectId: projectAlpha.id,
      taskId: "seed-task-1",
      actorId: raynar.id,
    },
    {
      id: "seed-log-6",
      action: "PROJECT_CREATED",
      details: `Created project "${projectBeta.name}"`,
      projectId: projectBeta.id,
      taskId: null,
      actorId: budi.id,
    },
  ];

  for (const log of seedLogs) {
    await prisma.activityLog.upsert({
      where: { id: log.id },
      update: {
        action: log.action,
        details: log.details,
        projectId: log.projectId,
        taskId: log.taskId,
        actorId: log.actorId,
      },
      create: log,
    });
  }

  console.log("Seed completed successfully:", {
    users: [admin.email, raynar.email, budi.email],
    projects: [projectAlpha.name, projectBeta.name],
    tasksCount: tasks.length,
  });
}

main()
  .catch((e) => {
    console.error("Error seeding database:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
