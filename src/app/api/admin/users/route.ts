import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuthContext, requireAdminRole } from "@/lib/auth-helpers";
import { RoleEnum } from "@/lib/validations";
import { deleteStoredFile } from "@/lib/storage";

const updateUserRoleSchema = z.object({
  userId: z.string().min(1, "userId is required"),
  role: RoleEnum,
});

export async function GET() {
  const authResult = await getAuthContext();
  if (!authResult.ok) return authResult.response;

  const forbidden = requireAdminRole(authResult.ctx.role);
  if (forbidden) return forbidden;

  const users = await prisma.user.findMany({
    select: {
      id: true,
      name: true,
      email: true,
      image: true,
      role: true,
      createdAt: true,
      _count: {
        select: {
          ownedProjects: true,
          memberships: true,
          assignedTasks: true,
        },
      },
    },
    orderBy: [{ role: "asc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ users });
}

export async function PATCH(req: NextRequest) {
  const authResult = await getAuthContext();
  if (!authResult.ok) return authResult.response;

  const forbidden = requireAdminRole(authResult.ctx.role);
  if (forbidden) return forbidden;

  try {
    const body = await req.json();
    const parsed = updateUserRoleSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid payload" },
        { status: 400 }
      );
    }

    const { userId, role } = parsed.data;

    if (userId === authResult.ctx.userId && role !== "ADMIN") {
      return NextResponse.json(
        { error: "You cannot demote your own Admin account" },
        { status: 400 }
      );
    }

    const existing = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const updated = await prisma.user.update({
      where: { id: userId },
      data: { role },
      select: {
        id: true,
        name: true,
        email: true,
        image: true,
        role: true,
        createdAt: true,
      },
    });

    return NextResponse.json({ user: updated });
  } catch (error) {
    console.error("Admin update user role error:", error);
    return NextResponse.json(
      { error: "Failed to update user role" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest) {
  const authResult = await getAuthContext();
  if (!authResult.ok) return authResult.response;

  const forbidden = requireAdminRole(authResult.ctx.role);
  if (forbidden) return forbidden;

  try {
    let userId = req.nextUrl.searchParams.get("userId");
    if (!userId) {
      const body = await req.json().catch(() => null);
      userId = body?.userId ?? null;
    }

    if (!userId) {
      return NextResponse.json({ error: "userId is required" }, { status: 400 });
    }

    if (userId === authResult.ctx.userId) {
      return NextResponse.json(
        { error: "You cannot delete your own Admin account" },
        { status: 400 }
      );
    }

    const target = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true },
    });

    if (!target) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    // Collect attachments from tasks that will be deleted (owned projects or assigned tasks)
    const attachmentsToDelete = await prisma.attachment.findMany({
      where: {
        OR: [
          { uploadedById: userId },
          { task: { assigneeId: userId } },
          { task: { project: { ownerId: userId } } },
        ],
      },
      select: { storedPath: true },
    });

    await prisma.$transaction(async (tx) => {
      // Remove tasks assigned to user in other people's projects
      await tx.task.deleteMany({
        where: { assigneeId: userId },
      });
      // Remove projects owned by user (cascades project_members and tasks)
      await tx.project.deleteMany({
        where: { ownerId: userId },
      });
      await tx.user.delete({
        where: { id: userId },
      });
    });

    await Promise.all(
      attachmentsToDelete.map((a) => deleteStoredFile(a.storedPath))
    );

    return NextResponse.json({ message: "User deleted successfully" });
  } catch (error) {
    console.error("Admin delete user error:", error);
    return NextResponse.json(
      { error: "Failed to delete user" },
      { status: 500 }
    );
  }
}
