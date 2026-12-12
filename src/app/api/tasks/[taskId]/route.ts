import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext, verifyProjectAccess } from "@/lib/auth-helpers";
import {
  isValidStatusTransition,
  STATUS_TRANSITION_ERROR,
  updateTaskSchema,
  validateAttachmentFile,
} from "@/lib/validations";
import {
  deleteStoredFile,
  InvalidFileSignatureError,
  saveUploadedFile,
} from "@/lib/storage";

type RouteContext = {
  params: Promise<{ taskId: string }>;
};

export async function PATCH(req: NextRequest, context: RouteContext) {
  const authResult = await getAuthContext();
  if (!authResult.ok) return authResult.response;

  const { taskId } = await context.params;

  const existingTask = await prisma.task.findUnique({
    where: { id: taskId },
    select: {
      id: true,
      title: true,
      projectId: true,
      status: true,
    },
  });

  if (!existingTask) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const access = await verifyProjectAccess(
    existingTask.projectId,
    authResult.ctx.userId,
    authResult.ctx.role
  );
  if (!access.ok) return access.response;

  try {
    const contentType = req.headers.get("content-type") ?? "";
    let rawData: Record<string, unknown> = {};
    let uploadedFile: File | null = null;

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      for (const key of ["title", "description", "assigneeId", "dueDate", "priority", "status"]) {
        const val = formData.get(key);
        if (typeof val === "string" && val.length > 0) {
          rawData[key] = val;
        }
      }
      const fileEntry = formData.get("attachment");
      if (fileEntry instanceof File && fileEntry.size > 0) {
        uploadedFile = fileEntry;
      }
    } else {
      rawData = await req.json();
    }

    const parsed = updateTaskSchema.safeParse(rawData);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid task update data",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { title, description, assigneeId, dueDate, priority, status } = parsed.data;

    if (status && !isValidStatusTransition(existingTask.status, status)) {
      return NextResponse.json(
        { error: STATUS_TRANSITION_ERROR },
        { status: 400 }
      );
    }

    if (assigneeId) {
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
    }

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

    const parsedDueDate = dueDate
      ? /^\d{4}-\d{2}-\d{2}$/.test(dueDate)
        ? new Date(`${dueDate}T17:00:00.000Z`)
        : new Date(dueDate)
      : undefined;

    const statusLabel = (s: string) =>
      s === "TODO" ? "To Do" : s === "IN_PROGRESS" ? "In Progress" : "Done";

    const updatedTask = await prisma.$transaction(async (tx) => {
      const updated = await tx.task.update({
        where: { id: taskId },
        data: {
          ...(title !== undefined ? { title } : {}),
          ...(description !== undefined ? { description } : {}),
          ...(assigneeId !== undefined ? { assigneeId } : {}),
          ...(parsedDueDate !== undefined ? { dueDate: parsedDueDate } : {}),
          ...(priority !== undefined ? { priority } : {}),
          ...(status !== undefined ? { status } : {}),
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
            orderBy: { createdAt: "desc" },
          },
        },
      });

      if (status && status !== existingTask.status) {
        await tx.activityLog.create({
          data: {
            action: "STATUS_CHANGED",
            details: `Moved "${updated.title}" from ${statusLabel(existingTask.status)} to ${statusLabel(status)}`,
            projectId: existingTask.projectId,
            taskId: updated.id,
            actorId: authResult.ctx.userId,
          },
        });
      } else {
        await tx.activityLog.create({
          data: {
            action: "TASK_UPDATED",
            details: `Updated task "${updated.title}"`,
            projectId: existingTask.projectId,
            taskId: updated.id,
            actorId: authResult.ctx.userId,
          },
        });
      }

      if (savedFileMeta) {
        await tx.activityLog.create({
          data: {
            action: "ATTACHMENT_UPLOADED",
            details: `Uploaded "${savedFileMeta.fileName}" to "${updated.title}"`,
            projectId: existingTask.projectId,
            taskId: updated.id,
            actorId: authResult.ctx.userId,
          },
        });
      }

      return updated;
    });

    return NextResponse.json({ task: updatedTask });
  } catch (error) {
    console.error("Update task error:", error);
    return NextResponse.json(
      { error: "Failed to update task" },
      { status: 500 }
    );
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  const authResult = await getAuthContext();
  if (!authResult.ok) return authResult.response;

  const { taskId } = await context.params;

  const existingTask = await prisma.task.findUnique({
    where: { id: taskId },
    include: {
      attachments: { select: { storedPath: true } },
    },
  });

  if (!existingTask) {
    return NextResponse.json({ error: "Task not found" }, { status: 404 });
  }

  const access = await verifyProjectAccess(
    existingTask.projectId,
    authResult.ctx.userId,
    authResult.ctx.role
  );
  if (!access.ok) return access.response;

  try {
    await prisma.$transaction(async (tx) => {
      await tx.task.delete({ where: { id: taskId } });
      await tx.activityLog.create({
        data: {
          action: "TASK_DELETED",
          details: `Deleted task "${existingTask.title}"`,
          projectId: existingTask.projectId,
          taskId: null,
          actorId: authResult.ctx.userId,
        },
      });
    });
    await Promise.all(
      existingTask.attachments.map((a) => deleteStoredFile(a.storedPath))
    );

    return NextResponse.json({ message: "Task deleted successfully" });
  } catch (error) {
    console.error("Delete task error:", error);
    return NextResponse.json(
      { error: "Failed to delete task" },
      { status: 500 }
    );
  }
}
