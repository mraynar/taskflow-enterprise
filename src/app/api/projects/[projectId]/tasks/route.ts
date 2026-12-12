import { NextRequest, NextResponse } from "next/server";
import type { Prisma, TaskStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getAuthContext, verifyProjectAccess } from "@/lib/auth-helpers";
import {
  createTaskSchema,
  validateAttachmentFile,
} from "@/lib/validations";
import { InvalidFileSignatureError, saveUploadedFile } from "@/lib/storage";

type RouteContext = {
  params: Promise<{ projectId: string }>;
};

export async function GET(req: NextRequest, context: RouteContext) {
  const authResult = await getAuthContext();
  if (!authResult.ok) return authResult.response;

  const { projectId } = await context.params;
  const access = await verifyProjectAccess(
    projectId,
    authResult.ctx.userId,
    authResult.ctx.role
  );
  if (!access.ok) return access.response;

  const { searchParams } = req.nextUrl;
  const status = searchParams.get("status");
  const assigneeId = searchParams.get("assigneeId");
  const query = searchParams.get("q")?.trim();

  const where: Prisma.TaskWhereInput = {
    projectId,
  };

  if (status && status !== "ALL" && ["TODO", "IN_PROGRESS", "DONE"].includes(status)) {
    where.status = status as TaskStatus;
  }

  if (assigneeId && assigneeId !== "ALL") {
    where.assigneeId = assigneeId;
  }

  if (query) {
    where.OR = [
      { title: { contains: query, mode: "insensitive" } },
      { description: { contains: query, mode: "insensitive" } },
    ];
  }

  const tasks = await prisma.task.findMany({
    where,
    include: {
      assignee: {
        select: { id: true, name: true, email: true, image: true, role: true },
      },
      attachments: {
        select: {
          id: true,
          fileName: true,
          mimeType: true,
          sizeBytes: true,
          createdAt: true,
          uploadedById: true,
        },
        orderBy: { createdAt: "desc" },
      },
    },
    orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ tasks });
}

export async function POST(req: NextRequest, context: RouteContext) {
  const authResult = await getAuthContext();
  if (!authResult.ok) return authResult.response;

  const { projectId } = await context.params;
  const access = await verifyProjectAccess(
    projectId,
    authResult.ctx.userId,
    authResult.ctx.role
  );
  if (!access.ok) return access.response;

  try {
    const contentType = req.headers.get("content-type") ?? "";
    let rawData: Record<string, unknown>;
    let uploadedFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      rawData = {
        title: formData.get("title"),
        description: formData.get("description"),
        assigneeId: formData.get("assigneeId"),
        dueDate: formData.get("dueDate"),
        priority: formData.get("priority"),
      };
      const fileEntry = formData.get("attachment");
      if (fileEntry instanceof File && fileEntry.size > 0) {
        uploadedFile = fileEntry;
      }
    } else {
      rawData = await req.json();
    }

    const parsed = createTaskSchema.safeParse(rawData);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid task data",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { title, description, assigneeId, dueDate, priority } = parsed.data;

    // Verify assigneeId is an active member or owner of this project
    const isProjectOwner = access.project.ownerId === assigneeId;
    const isProjectMember = access.project.members.some(
      (m) => m.userId === assigneeId
    );
    if (!isProjectOwner && !isProjectMember) {
      return NextResponse.json(
        { error: "Assignee must be an active member of this project" },
        { status: 400 }
      );
    }

    // Validate optional file attachment before creating DB records
    let savedFileMeta: {
      storedPath: string;
      fileName: string;
      mimeType: string;
      sizeBytes: number;
    } | null = null;

    if (uploadedFile) {
      const validation = validateAttachmentFile({
        name: uploadedFile.name,
        type: uploadedFile.type,
        size: uploadedFile.size,
      });
      if (!validation.valid) {
        return NextResponse.json({ error: validation.error }, { status: 400 });
      }
      try {
        savedFileMeta = await saveUploadedFile(uploadedFile);
      } catch (err) {
        if (err instanceof InvalidFileSignatureError) {
          return NextResponse.json({ error: err.message }, { status: 400 });
        }
        throw err;
      }
    }

    const parsedDueDate = /^\d{4}-\d{2}-\d{2}$/.test(dueDate)
      ? new Date(`${dueDate}T17:00:00.000Z`)
      : new Date(dueDate);

    const task = await prisma.$transaction(async (tx) => {
      const created = await tx.task.create({
        data: {
          title,
          description,
          status: "TODO",
          priority,
          dueDate: parsedDueDate,
          projectId,
          assigneeId,
          ...(savedFileMeta
            ? {
                attachments: {
                  create: {
                    fileName: savedFileMeta.fileName,
                    storedPath: savedFileMeta.storedPath,
                    mimeType: savedFileMeta.mimeType,
                    sizeBytes: savedFileMeta.sizeBytes,
                    uploadedById: authResult.ctx.userId,
                  },
                },
              }
            : {}),
        },
        include: {
          assignee: {
            select: { id: true, name: true, email: true, image: true, role: true },
          },
          attachments: {
            select: {
              id: true,
              fileName: true,
              mimeType: true,
              sizeBytes: true,
              createdAt: true,
              uploadedById: true,
            },
          },
        },
      });

      await tx.activityLog.create({
        data: {
          action: "TASK_CREATED",
          details: `Created task "${created.title}" (Priority: ${created.priority})`,
          projectId,
          taskId: created.id,
          actorId: authResult.ctx.userId,
        },
      });

      if (savedFileMeta) {
        await tx.activityLog.create({
          data: {
            action: "ATTACHMENT_UPLOADED",
            details: `Uploaded "${savedFileMeta.fileName}" to "${created.title}"`,
            projectId,
            taskId: created.id,
            actorId: authResult.ctx.userId,
          },
        });
      }

      return created;
    });

    return NextResponse.json({ task }, { status: 201 });
  } catch (error) {
    console.error("Create task error:", error);
    return NextResponse.json(
      { error: "Failed to create task" },
      { status: 500 }
    );
  }
}
