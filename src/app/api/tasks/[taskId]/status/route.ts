import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext, verifyProjectAccess } from "@/lib/auth-helpers";
import {
  isValidStatusTransition,
  STATUS_TRANSITION_ERROR,
  updateTaskStatusSchema,
} from "@/lib/validations";

type RouteContext = {
  params: Promise<{ taskId: string }>;
};

export async function PATCH(req: NextRequest, context: RouteContext) {
  const authResult = await getAuthContext();
  if (!authResult.ok) return authResult.response;

  const { taskId } = await context.params;

  const existingTask = await prisma.task.findUnique({
    where: { id: taskId },
    select: { id: true, title: true, projectId: true, status: true },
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
    const body = await req.json();
    const parsed = updateTaskStatusSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid task status" },
        { status: 400 }
      );
    }

    const nextStatus = parsed.data.status;

    if (!isValidStatusTransition(existingTask.status, nextStatus)) {
      return NextResponse.json(
        { error: STATUS_TRANSITION_ERROR },
        { status: 400 }
      );
    }

    const statusLabel = (s: string) =>
      s === "TODO" ? "To Do" : s === "IN_PROGRESS" ? "In Progress" : "Done";

    const task = await prisma.$transaction(async (tx) => {
      const updated = await tx.task.update({
        where: { id: taskId },
        data: { status: nextStatus },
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

      if (nextStatus !== existingTask.status) {
        await tx.activityLog.create({
          data: {
            action: "STATUS_CHANGED",
            details: `Moved "${existingTask.title}" from ${statusLabel(existingTask.status)} to ${statusLabel(nextStatus)}`,
            projectId: existingTask.projectId,
            taskId: updated.id,
            actorId: authResult.ctx.userId,
          },
        });
      }

      return updated;
    });

    return NextResponse.json({ task });
  } catch (error) {
    console.error("Update task status error:", error);
    return NextResponse.json(
      { error: "Failed to update task status" },
      { status: 500 }
    );
  }
}
