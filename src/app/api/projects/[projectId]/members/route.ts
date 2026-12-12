import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext, verifyProjectOwnerOrAdmin } from "@/lib/auth-helpers";
import { addMemberSchema } from "@/lib/validations";

type RouteContext = {
  params: Promise<{ projectId: string }>;
};

export async function POST(req: NextRequest, context: RouteContext) {
  const authResult = await getAuthContext();
  if (!authResult.ok) return authResult.response;

  const { projectId } = await context.params;
  const access = await verifyProjectOwnerOrAdmin(
    projectId,
    authResult.ctx.userId,
    authResult.ctx.role
  );
  if (!access.ok) return access.response;

  try {
    const body = await req.json();
    const parsed = addMemberSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? "Invalid email address" },
        { status: 400 }
      );
    }

    const { email } = parsed.data;

    const userToAdd = await prisma.user.findUnique({
      where: { email },
      select: { id: true, name: true, email: true, image: true, role: true },
    });

    if (!userToAdd) {
      return NextResponse.json(
        { error: `No registered user found with email "${email}"` },
        { status: 404 }
      );
    }

    const existingMembership = await prisma.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId,
          userId: userToAdd.id,
        },
      },
    });

    if (existingMembership) {
      return NextResponse.json(
        { error: `${userToAdd.email} is already a member of this project` },
        { status: 409 }
      );
    }

    const membership = await prisma.$transaction(async (tx) => {
      const created = await tx.projectMember.create({
        data: {
          projectId,
          userId: userToAdd.id,
        },
        include: {
          user: {
            select: { id: true, name: true, email: true, image: true, role: true },
          },
        },
      });
      await tx.activityLog.create({
        data: {
          action: "MEMBER_ADDED",
          details: `Added ${userToAdd.name || userToAdd.email} to the project`,
          projectId,
          actorId: authResult.ctx.userId,
        },
      });
      return created;
    });

    return NextResponse.json({ member: membership }, { status: 201 });
  } catch (error) {
    console.error("Add member error:", error);
    return NextResponse.json(
      { error: "Failed to add member to project" },
      { status: 500 }
    );
  }
}

export async function DELETE(req: NextRequest, context: RouteContext) {
  const authResult = await getAuthContext();
  if (!authResult.ok) return authResult.response;

  const { projectId } = await context.params;
  const access = await verifyProjectOwnerOrAdmin(
    projectId,
    authResult.ctx.userId,
    authResult.ctx.role
  );
  if (!access.ok) return access.response;

  try {
    let userId = req.nextUrl.searchParams.get("userId");
    if (!userId) {
      const body = await req.json().catch(() => null);
      userId = body?.userId ?? null;
    }

    if (!userId) {
      return NextResponse.json(
        { error: "userId is required to remove a member" },
        { status: 400 }
      );
    }

    if (userId === access.project.ownerId) {
      return NextResponse.json(
        { error: "Cannot remove the project owner from project members" },
        { status: 400 }
      );
    }

    const existing = await prisma.projectMember.findUnique({
      where: {
        projectId_userId: {
          projectId,
          userId,
        },
      },
      include: {
        user: { select: { name: true, email: true } },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "User is not a member of this project" },
        { status: 404 }
      );
    }

    // Reassign any tasks assigned to the removed member back to the project owner
    await prisma.$transaction(async (tx) => {
      await tx.task.updateMany({
        where: { projectId, assigneeId: userId },
        data: { assigneeId: access.project.ownerId },
      });
      await tx.projectMember.delete({
        where: {
          projectId_userId: {
            projectId,
            userId,
          },
        },
      });
      await tx.activityLog.create({
        data: {
          action: "MEMBER_REMOVED",
          details: `Removed ${existing.user.name || existing.user.email} from the project`,
          projectId,
          actorId: authResult.ctx.userId,
        },
      });
    });

    return NextResponse.json({ message: "Member removed from project" });
  } catch (error) {
    console.error("Remove member error:", error);
    return NextResponse.json(
      { error: "Failed to remove member" },
      { status: 500 }
    );
  }
}
