import path from "node:path";
import fs from "node:fs/promises";
import { PrismaClient, Role, TaskPriority, TaskStatus } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();

function offsetDays(daysFromNow: number): Date {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  date.setHours(17, 0, 0, 0);
  return date;
}

function hoursAgo(hours: number): Date {
  return new Date(Date.now() - hours * 60 * 60 * 1000);
}

function buildMinimalPdf(titleText: string): string {
  return `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length ${titleText.length + 34} >> stream
BT /F1 14 Tf 72 720 Td (${titleText}) Tj ET
endstream endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000241 00000 n 
0000000370 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
438
%%EOF
`;
}

async function main() {
  console.log("Seeding TaskFlow Enterprise database...");

  const passwordHash = await bcrypt.hash("Password123!", 10);

  // 1. Upsert 6 Users (1 Admin, 5 Members)
  const admin = await prisma.user.upsert({
    where: { email: "admin@taskflow.io" },
    update: { name: "System Admin", role: Role.ADMIN, password: passwordHash },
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
    update: { name: "Budi Santoso", role: Role.MEMBER, password: passwordHash },
    create: {
      email: "budi@taskflow.io",
      name: "Budi Santoso",
      role: Role.MEMBER,
      password: passwordHash,
    },
  });

  const siti = await prisma.user.upsert({
    where: { email: "siti.rahma@taskflow.io" },
    update: { name: "Siti Rahmawati", role: Role.MEMBER, password: passwordHash },
    create: {
      email: "siti.rahma@taskflow.io",
      name: "Siti Rahmawati",
      role: Role.MEMBER,
      password: passwordHash,
    },
  });

  const dimas = await prisma.user.upsert({
    where: { email: "dimas.pratama@taskflow.io" },
    update: { name: "Dimas Pratama", role: Role.MEMBER, password: passwordHash },
    create: {
      email: "dimas.pratama@taskflow.io",
      name: "Dimas Pratama",
      role: Role.MEMBER,
      password: passwordHash,
    },
  });

  const nadia = await prisma.user.upsert({
    where: { email: "nadia.putri@taskflow.io" },
    update: { name: "Nadia Putri", role: Role.MEMBER, password: passwordHash },
    create: {
      email: "nadia.putri@taskflow.io",
      name: "Nadia Putri",
      role: Role.MEMBER,
      password: passwordHash,
    },
  });

  // 2. Upsert 5 Enterprise Projects
  const projectsData = [
    {
      id: "seed-project-alpha",
      name: "Enterprise Core Portal Revamp",
      description:
        "Modernizing the enterprise internal portal with role-based access control, Kanban workflows, and secure document sharing.",
      ownerId: raynar.id,
    },
    {
      id: "seed-project-beta",
      name: "Cloud Infrastructure & Kubernetes Migration",
      description:
        "Migrating core microservices to containerized PostgreSQL clusters with automated CI/CD verification and zero-downtime rollouts.",
      ownerId: budi.id,
    },
    {
      id: "seed-project-gamma",
      name: "Zero-Trust IAM & OAuth Security Audit",
      description:
        "Hardening session revocation, OAuth 2.0 callback policies, and magic-byte attachment verification across all REST endpoints.",
      ownerId: raynar.id,
    },
    {
      id: "seed-project-delta",
      name: "Customer Analytics & Executive BI Pipeline",
      description:
        "Building real-time warehouse aggregations, cohort retention views, and scheduled executive KPI exports.",
      ownerId: siti.id,
    },
    {
      id: "seed-project-epsilon",
      name: "Mobile Field Operations Gateway v2",
      description:
        "High-availability API gateway and offline sync protocol for field engineering tablets (Admin global visibility demo).",
      ownerId: dimas.id,
    },
  ];

  for (const p of projectsData) {
    await prisma.project.upsert({
      where: { id: p.id },
      update: { name: p.name, description: p.description, ownerId: p.ownerId },
      create: p,
    });
  }

  // 3. Upsert Project Memberships
  const memberships = [
    // Project 1: Raynar (Owner), Budi, Siti, Dimas, Admin
    { projectId: "seed-project-alpha", userId: raynar.id },
    { projectId: "seed-project-alpha", userId: budi.id },
    { projectId: "seed-project-alpha", userId: siti.id },
    { projectId: "seed-project-alpha", userId: dimas.id },
    { projectId: "seed-project-alpha", userId: admin.id },
    // Project 2: Budi (Owner), Raynar, Dimas, Nadia
    { projectId: "seed-project-beta", userId: budi.id },
    { projectId: "seed-project-beta", userId: raynar.id },
    { projectId: "seed-project-beta", userId: dimas.id },
    { projectId: "seed-project-beta", userId: nadia.id },
    // Project 3: Raynar (Owner), Siti, Admin
    { projectId: "seed-project-gamma", userId: raynar.id },
    { projectId: "seed-project-gamma", userId: siti.id },
    { projectId: "seed-project-gamma", userId: admin.id },
    // Project 4: Siti (Owner), Raynar, Nadia
    { projectId: "seed-project-delta", userId: siti.id },
    { projectId: "seed-project-delta", userId: raynar.id },
    { projectId: "seed-project-delta", userId: nadia.id },
    // Project 5: Dimas (Owner), Budi, Admin (Raynar NOT included for RBAC demo)
    { projectId: "seed-project-epsilon", userId: dimas.id },
    { projectId: "seed-project-epsilon", userId: budi.id },
    { projectId: "seed-project-epsilon", userId: admin.id },
  ];

  for (const m of memberships) {
    await prisma.projectMember.upsert({
      where: { projectId_userId: { projectId: m.projectId, userId: m.userId } },
      update: {},
      create: m,
    });
  }

  // 4. Upsert 24 Realistic Tasks across all 5 projects
  const tasks = [
    // Project 1: Enterprise Core Portal Revamp (6 tasks: 3 DONE, 2 IN_PROGRESS, 1 TODO -> 50% / ~45%)
    {
      id: "seed-task-1",
      title: "Design PostgreSQL ERD & Prisma Schema",
      description:
        "Define relational tables for users, accounts, projects, project_members, tasks, attachments, and activity_logs with strict foreign keys.",
      status: TaskStatus.DONE,
      priority: TaskPriority.HIGH,
      dueDate: offsetDays(3),
      projectId: "seed-project-alpha",
      assigneeId: raynar.id,
    },
    {
      id: "seed-task-2",
      title: "Implement Auth.js v5 Credentials & OAuth",
      description:
        "Configure Google, GitHub, and Credentials providers with bcrypt password hashing and httpOnly JWT session cookies.",
      status: TaskStatus.DONE,
      priority: TaskPriority.HIGH,
      dueDate: offsetDays(4),
      projectId: "seed-project-alpha",
      assigneeId: budi.id,
    },
    {
      id: "seed-task-3",
      title: "Build Interactive Kanban Board & Table Toggle",
      description:
        "Create 3-column Kanban board with HTML5 drag-and-drop, sequential status transitions, and assignee/status filters.",
      status: TaskStatus.DONE,
      priority: TaskPriority.MEDIUM,
      dueDate: offsetDays(5),
      projectId: "seed-project-alpha",
      assigneeId: siti.id,
    },
    {
      id: "seed-task-4",
      title: "Add Private File Upload & Authenticated Download",
      description:
        "Validate PDF, PNG, JPG, and DOCX attachments up to 2MB with magic-byte inspection and membership-checked download streaming.",
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
      dueDate: offsetDays(1), // Due Soon (+1 day)
      projectId: "seed-project-alpha",
      assigneeId: raynar.id,
    },
    {
      id: "seed-task-5",
      title: "Publish Interactive OpenAPI 3.0.3 Explorer",
      description:
        "Expose /api/openapi specification and build live Try It Out request tester at /api-docs.",
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.MEDIUM,
      dueDate: offsetDays(6),
      projectId: "seed-project-alpha",
      assigneeId: dimas.id,
    },
    {
      id: "seed-task-6",
      title: "Finalize Production Load & Concurrency Testing",
      description:
        "Run k6 load profiles against /api/projects and /api/tasks endpoints before release sign-off.",
      status: TaskStatus.TODO,
      priority: TaskPriority.LOW,
      dueDate: offsetDays(12),
      projectId: "seed-project-alpha",
      assigneeId: admin.id,
    },

    // Project 2: Cloud Infrastructure & Kubernetes Migration (5 tasks: 3 DONE, 1 IN_PROGRESS Overdue, 1 TODO -> 60%)
    {
      id: "seed-task-7",
      title: "Provision Staging PostgreSQL Cluster",
      description:
        "Set up managed PostgreSQL 16 instance with automated daily snapshots and PgBouncer connection pooling.",
      status: TaskStatus.DONE,
      priority: TaskPriority.HIGH,
      dueDate: offsetDays(2),
      projectId: "seed-project-beta",
      assigneeId: budi.id,
    },
    {
      id: "seed-task-8",
      title: "Containerize Next.js Standalone Production Image",
      description:
        "Optimize multi-stage Dockerfile with non-root user and minimal runtime footprint.",
      status: TaskStatus.DONE,
      priority: TaskPriority.MEDIUM,
      dueDate: offsetDays(4),
      projectId: "seed-project-beta",
      assigneeId: dimas.id,
    },
    {
      id: "seed-task-9",
      title: "Configure Prometheus & Grafana SLO Alerts",
      description:
        "Add p95 latency, error-rate, and PostgreSQL connection saturation dashboards.",
      status: TaskStatus.DONE,
      priority: TaskPriority.LOW,
      dueDate: offsetDays(6),
      projectId: "seed-project-beta",
      assigneeId: nadia.id,
    },
    {
      id: "seed-task-10",
      title: "Configure Zero-Downtime Rolling Deployments",
      description:
        "Update Kubernetes readiness/liveness probes and PodDisruptionBudget for zero-downtime cutover.",
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
      dueDate: offsetDays(-2), // Overdue (-2 days)
      projectId: "seed-project-beta",
      assigneeId: raynar.id,
    },
    {
      id: "seed-task-11",
      title: "Execute Multi-Region Failover Drill",
      description:
        "Validate automated DNS failover and read-replica promotion under simulated AZ outage.",
      status: TaskStatus.TODO,
      priority: TaskPriority.MEDIUM,
      dueDate: offsetDays(10),
      projectId: "seed-project-beta",
      assigneeId: budi.id,
    },

    // Project 3: Zero-Trust IAM & OAuth Security Audit (4 tasks: 2 DONE, 1 IN_PROGRESS, 1 TODO)
    {
      id: "seed-task-12",
      title: "Enforce Immediate Session Revocation on User Delete",
      description:
        "Verify live PostgreSQL user existence inside getAuthContext() to reject stale JWTs immediately.",
      status: TaskStatus.DONE,
      priority: TaskPriority.HIGH,
      dueDate: offsetDays(3),
      projectId: "seed-project-gamma",
      assigneeId: raynar.id,
    },
    {
      id: "seed-task-13",
      title: "Implement Binary Magic-Byte Signature Checks",
      description:
        "Inspect binary headers for PDF, PNG, JPG, and DOCX uploads to block renamed executables.",
      status: TaskStatus.DONE,
      priority: TaskPriority.HIGH,
      dueDate: offsetDays(4),
      projectId: "seed-project-gamma",
      assigneeId: siti.id,
    },
    {
      id: "seed-task-14",
      title: "Audit Cross-Tenant 403 Enforcement Across All APIs",
      description:
        "Run automated RBAC matrix verification for MEMBER vs ADMIN access boundaries.",
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.MEDIUM,
      dueDate: offsetDays(7),
      projectId: "seed-project-gamma",
      assigneeId: admin.id,
    },
    {
      id: "seed-task-15",
      title: "Document OAuth 2.0 Redirect URI Hardening",
      description:
        "Publish production callback URL allowlist policy for Google Cloud and GitHub OAuth apps.",
      status: TaskStatus.TODO,
      priority: TaskPriority.LOW,
      dueDate: offsetDays(11),
      projectId: "seed-project-gamma",
      assigneeId: raynar.id,
    },

    // Project 4: Customer Analytics & Executive BI Pipeline (5 tasks: 1 DONE -> 20%, 2 IN_PROGRESS, 2 TODO)
    {
      id: "seed-task-16",
      title: "Define Star Schema for Workspace Telemetry",
      description:
        "Model fact_task_transitions and dim_projects tables for weekly executive reporting.",
      status: TaskStatus.DONE,
      priority: TaskPriority.MEDIUM,
      dueDate: offsetDays(3),
      projectId: "seed-project-delta",
      assigneeId: siti.id,
    },
    {
      id: "seed-task-17",
      title: "Build Incremental CDC Sync Worker",
      description:
        "Stream activity_logs changes into analytical warehouse with idempotent checkpoints.",
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
      dueDate: offsetDays(5),
      projectId: "seed-project-delta",
      assigneeId: nadia.id,
    },
    {
      id: "seed-task-18",
      title: "Design Cohort Completion Velocity Charts",
      description:
        "Compute median cycle time from TODO to DONE per project team.",
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.MEDIUM,
      dueDate: offsetDays(8),
      projectId: "seed-project-delta",
      assigneeId: raynar.id,
    },
    {
      id: "seed-task-19",
      title: "Add CSV & PDF Executive Summary Export",
      description:
        "Allow project owners to export monthly SLA compliance reports.",
      status: TaskStatus.TODO,
      priority: TaskPriority.LOW,
      dueDate: offsetDays(14),
      projectId: "seed-project-delta",
      assigneeId: siti.id,
    },
    {
      id: "seed-task-20",
      title: "Validate Data Retention & Anonymization Rules",
      description:
        "Ensure deleted user identifiers are masked in historical BI aggregates.",
      status: TaskStatus.TODO,
      priority: TaskPriority.HIGH,
      dueDate: offsetDays(9),
      projectId: "seed-project-delta",
      assigneeId: nadia.id,
    },

    // Project 5: Mobile Field Operations Gateway v2 (4 tasks, Admin/Dimas/Budi only)
    {
      id: "seed-task-21",
      title: "Implement Offline Delta Sync Endpoint",
      description:
        "Support conflict-free task status synchronization for field engineering tablets.",
      status: TaskStatus.DONE,
      priority: TaskPriority.HIGH,
      dueDate: offsetDays(4),
      projectId: "seed-project-epsilon",
      assigneeId: dimas.id,
    },
    {
      id: "seed-task-22",
      title: "Add Token Bucket Rate Limiting on Gateway",
      description:
        "Protect mobile API routes against burst retries during cellular reconnects.",
      status: TaskStatus.IN_PROGRESS,
      priority: TaskPriority.HIGH,
      dueDate: offsetDays(6),
      projectId: "seed-project-epsilon",
      assigneeId: budi.id,
    },
    {
      id: "seed-task-23",
      title: "Configure Push Notification Webhook Relay",
      description:
        "Dispatch assignment alerts to mobile devices via FCM and APNs.",
      status: TaskStatus.TODO,
      priority: TaskPriority.MEDIUM,
      dueDate: offsetDays(10),
      projectId: "seed-project-epsilon",
      assigneeId: admin.id,
    },
    {
      id: "seed-task-24",
      title: "Write Gateway Contract Integration Tests",
      description:
        "Verify payload backward compatibility with mobile client v1.8+.",
      status: TaskStatus.TODO,
      priority: TaskPriority.LOW,
      dueDate: offsetDays(15),
      projectId: "seed-project-epsilon",
      assigneeId: dimas.id,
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

  // 5. Generate 3 valid sample files in storage/uploads/ & upsert Attachments
  const uploadDir = path.resolve(process.cwd(), "storage", "uploads");
  await fs.mkdir(uploadDir, { recursive: true });

  const archPdfName = "seed-architecture-spec.pdf";
  const archPdfPath = path.join(uploadDir, archPdfName);
  await fs.writeFile(
    archPdfPath,
    buildMinimalPdf("TaskFlow Enterprise - Architecture Specification v1.0"),
    "utf8"
  );
  const archPdfStat = await fs.stat(archPdfPath);

  const secPdfName = "seed-security-audit-checklist.pdf";
  const secPdfPath = path.join(uploadDir, secPdfName);
  await fs.writeFile(
    secPdfPath,
    buildMinimalPdf("TaskFlow Enterprise - Zero-Trust Security Audit Checklist"),
    "utf8"
  );
  const secPdfStat = await fs.stat(secPdfPath);

  const docxName = "seed-api-integration-guide.docx";
  const docxPath = path.join(uploadDir, docxName);
  // Valid minimal ZIP/DOCX magic bytes (PK\x03\x04) + placeholder OOXML header
  const minimalDocxBuffer = Buffer.concat([
    Buffer.from([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00, 0x00, 0x00]),
    Buffer.from("TaskFlow Enterprise API Integration Guide v1.0", "utf8"),
  ]);
  await fs.writeFile(docxPath, minimalDocxBuffer);
  const docxStat = await fs.stat(docxPath);

  const attachments = [
    {
      id: "seed-attachment-1",
      fileName: "TaskFlow-Architecture-Spec.pdf",
      storedPath: archPdfName,
      mimeType: "application/pdf",
      sizeBytes: archPdfStat.size,
      taskId: "seed-task-1",
      uploadedById: raynar.id,
    },
    {
      id: "seed-attachment-2",
      fileName: "API-Integration-Guide.docx",
      storedPath: docxName,
      mimeType:
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      sizeBytes: docxStat.size,
      taskId: "seed-task-5",
      uploadedById: dimas.id,
    },
    {
      id: "seed-attachment-3",
      fileName: "Kubernetes-Rollout-Spec.pdf",
      storedPath: archPdfName,
      mimeType: "application/pdf",
      sizeBytes: archPdfStat.size,
      taskId: "seed-task-10",
      uploadedById: budi.id,
    },
    {
      id: "seed-attachment-4",
      fileName: "Zero-Trust-Security-Checklist.pdf",
      storedPath: secPdfName,
      mimeType: "application/pdf",
      sizeBytes: secPdfStat.size,
      taskId: "seed-task-13",
      uploadedById: siti.id,
    },
  ];

  for (const att of attachments) {
    await prisma.attachment.upsert({
      where: { id: att.id },
      update: att,
      create: att,
    });
  }

  // 6. Seed 22 chronological ActivityLog entries across the last 48 hours
  const seedLogs = [
    {
      id: "seed-log-1",
      action: "PROJECT_CREATED",
      details: 'Created project "Enterprise Core Portal Revamp"',
      projectId: "seed-project-alpha",
      taskId: null,
      actorId: raynar.id,
      createdAt: hoursAgo(47),
    },
    {
      id: "seed-log-2",
      action: "MEMBER_ADDED",
      details: "Added Budi Santoso to the project",
      projectId: "seed-project-alpha",
      taskId: null,
      actorId: raynar.id,
      createdAt: hoursAgo(46),
    },
    {
      id: "seed-log-3",
      action: "MEMBER_ADDED",
      details: "Added Siti Rahmawati to the project",
      projectId: "seed-project-alpha",
      taskId: null,
      actorId: raynar.id,
      createdAt: hoursAgo(45),
    },
    {
      id: "seed-log-4",
      action: "MEMBER_ADDED",
      details: "Added Dimas Pratama to the project",
      projectId: "seed-project-alpha",
      taskId: null,
      actorId: raynar.id,
      createdAt: hoursAgo(44),
    },
    {
      id: "seed-log-5",
      action: "TASK_CREATED",
      details: 'Created task "Design PostgreSQL ERD & Prisma Schema" (Priority: HIGH)',
      projectId: "seed-project-alpha",
      taskId: "seed-task-1",
      actorId: raynar.id,
      createdAt: hoursAgo(40),
    },
    {
      id: "seed-log-6",
      action: "ATTACHMENT_UPLOADED",
      details: 'Uploaded "TaskFlow-Architecture-Spec.pdf" to "Design PostgreSQL ERD & Prisma Schema"',
      projectId: "seed-project-alpha",
      taskId: "seed-task-1",
      actorId: raynar.id,
      createdAt: hoursAgo(38),
    },
    {
      id: "seed-log-7",
      action: "STATUS_CHANGED",
      details: 'Moved "Design PostgreSQL ERD & Prisma Schema" from In Progress to Done',
      projectId: "seed-project-alpha",
      taskId: "seed-task-1",
      actorId: raynar.id,
      createdAt: hoursAgo(32),
    },
    {
      id: "seed-log-8",
      action: "STATUS_CHANGED",
      details: 'Moved "Implement Auth.js v5 Credentials & OAuth" from In Progress to Done',
      projectId: "seed-project-alpha",
      taskId: "seed-task-2",
      actorId: budi.id,
      createdAt: hoursAgo(24),
    },
    {
      id: "seed-log-9",
      action: "TASK_UPDATED",
      details: 'Updated task "Add Private File Upload & Authenticated Download"',
      projectId: "seed-project-alpha",
      taskId: "seed-task-4",
      actorId: raynar.id,
      createdAt: hoursAgo(12),
    },
    {
      id: "seed-log-10",
      action: "ATTACHMENT_UPLOADED",
      details: 'Uploaded "API-Integration-Guide.docx" to "Publish Interactive OpenAPI 3.0.3 Explorer"',
      projectId: "seed-project-alpha",
      taskId: "seed-task-5",
      actorId: dimas.id,
      createdAt: hoursAgo(3),
    },
    {
      id: "seed-log-11",
      action: "PROJECT_CREATED",
      details: 'Created project "Cloud Infrastructure & Kubernetes Migration"',
      projectId: "seed-project-beta",
      taskId: null,
      actorId: budi.id,
      createdAt: hoursAgo(42),
    },
    {
      id: "seed-log-12",
      action: "MEMBER_ADDED",
      details: "Added Muhammad Raynar Hammam to the project",
      projectId: "seed-project-beta",
      taskId: null,
      actorId: budi.id,
      createdAt: hoursAgo(41),
    },
    {
      id: "seed-log-13",
      action: "TASK_CREATED",
      details: 'Created task "Configure Zero-Downtime Rolling Deployments" (Priority: HIGH)',
      projectId: "seed-project-beta",
      taskId: "seed-task-10",
      actorId: budi.id,
      createdAt: hoursAgo(28),
    },
    {
      id: "seed-log-14",
      action: "ATTACHMENT_UPLOADED",
      details: 'Uploaded "Kubernetes-Rollout-Spec.pdf" to "Configure Zero-Downtime Rolling Deployments"',
      projectId: "seed-project-beta",
      taskId: "seed-task-10",
      actorId: budi.id,
      createdAt: hoursAgo(20),
    },
    {
      id: "seed-log-15",
      action: "STATUS_CHANGED",
      details: 'Moved "Provision Staging PostgreSQL Cluster" from In Progress to Done',
      projectId: "seed-project-beta",
      taskId: "seed-task-7",
      actorId: budi.id,
      createdAt: hoursAgo(8),
    },
    {
      id: "seed-log-16",
      action: "PROJECT_CREATED",
      details: 'Created project "Zero-Trust IAM & OAuth Security Audit"',
      projectId: "seed-project-gamma",
      taskId: null,
      actorId: raynar.id,
      createdAt: hoursAgo(36),
    },
    {
      id: "seed-log-17",
      action: "ATTACHMENT_UPLOADED",
      details: 'Uploaded "Zero-Trust-Security-Checklist.pdf" to "Implement Binary Magic-Byte Signature Checks"',
      projectId: "seed-project-gamma",
      taskId: "seed-task-13",
      actorId: siti.id,
      createdAt: hoursAgo(14),
    },
    {
      id: "seed-log-18",
      action: "STATUS_CHANGED",
      details: 'Moved "Implement Binary Magic-Byte Signature Checks" from In Progress to Done',
      projectId: "seed-project-gamma",
      taskId: "seed-task-13",
      actorId: siti.id,
      createdAt: hoursAgo(6),
    },
    {
      id: "seed-log-19",
      action: "PROJECT_CREATED",
      details: 'Created project "Customer Analytics & Executive BI Pipeline"',
      projectId: "seed-project-delta",
      taskId: null,
      actorId: siti.id,
      createdAt: hoursAgo(30),
    },
    {
      id: "seed-log-20",
      action: "STATUS_CHANGED",
      details: 'Moved "Build Incremental CDC Sync Worker" from To Do to In Progress',
      projectId: "seed-project-delta",
      taskId: "seed-task-17",
      actorId: nadia.id,
      createdAt: hoursAgo(5),
    },
    {
      id: "seed-log-21",
      action: "PROJECT_CREATED",
      details: 'Created project "Mobile Field Operations Gateway v2"',
      projectId: "seed-project-epsilon",
      taskId: null,
      actorId: dimas.id,
      createdAt: hoursAgo(26),
    },
    {
      id: "seed-log-22",
      action: "STATUS_CHANGED",
      details: 'Moved "Implement Offline Delta Sync Endpoint" from In Progress to Done',
      projectId: "seed-project-epsilon",
      taskId: "seed-task-21",
      actorId: dimas.id,
      createdAt: hoursAgo(2),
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
        createdAt: log.createdAt,
      },
      create: log,
    });
  }

  console.log("Seed completed successfully:", {
    users: [
      admin.email,
      raynar.email,
      budi.email,
      siti.email,
      dimas.email,
      nadia.email,
    ],
    projectsCount: projectsData.length,
    tasksCount: tasks.length,
    attachmentsCount: attachments.length,
    activityLogsCount: seedLogs.length,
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
