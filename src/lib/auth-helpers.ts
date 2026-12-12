import { NextResponse } from "next/server";
import type { Role } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { canAccessProject } from "@/lib/rbac";

export { canAccessProject };

export interface AuthContext {
  userId: string;
  role: Role;
  email: string;
  name: string | null;
}

export async function getAuthContext(): Promise<
  { ok: true; ctx: AuthContext } | { ok: false; response: NextResponse }
> {
  const session = await auth();
  if (!session?.user?.id) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  // Verify user still exists in PostgreSQL (immediate revocation if deleted by Admin)
  const dbUser = await prisma.user.findUnique({
    where: { id: session.user.id },
    select: { id: true, role: true, email: true, name: true },
  });

  if (!dbUser) {
    return {
      ok: false,
      response: NextResponse.json(
        { error: "Account no longer exists or session revoked" },
        { status: 401 }
      ),
    };
  }

  return {
    ok: true,
    ctx: {
      userId: dbUser.id,
      role: dbUser.role,
      email: dbUser.email,
      name: dbUser.name,
    },
  };
}

export function requireAdminRole(role: Role): NextResponse | null {
  if (role !== "ADMIN") {
    return NextResponse.json(
      { error: "Forbidden: Admin privileges required" },
      { status: 403 }
    );
  }
  return null;
}

export async function verifyProjectAccess(
  projectId: string,
  userId: string,
  role: Role
) {
  const project = await prisma.project.findUnique({
    where: { id: projectId },
    include: {
      owner: {
        select: { id: true, name: true, email: true, image: true, role: true },
      },
      members: {
        include: {
          user: {
            select: { id: true, name: true, email: true, image: true, role: true },
          },
        },
      },
    },
  });

  if (!project) {
    return {
      ok: false as const,
      response: NextResponse.json({ error: "Project not found" }, { status: 404 }),
    };
  }

  const isOwner = project.ownerId === userId;
  const isMember = project.members.some((m) => m.userId === userId);
  const allowed = canAccessProject(
    role,
    userId,
    project.ownerId,
    project.members.map((m) => m.userId)
  );

  if (!allowed) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Forbidden: You do not have access to this project" },
        { status: 403 }
      ),
    };
  }

  return {
    ok: true as const,
    project,
    isOwner,
    isMember,
  };
}

export async function verifyProjectOwnerOrAdmin(
  projectId: string,
  userId: string,
  role: Role
) {
  const access = await verifyProjectAccess(projectId, userId, role);
  if (!access.ok) return access;

  if (role !== "ADMIN" && !access.isOwner) {
    return {
      ok: false as const,
      response: NextResponse.json(
        { error: "Forbidden: Only the project owner or an Admin can perform this action" },
        { status: 403 }
      ),
    };
  }

  return access;
}
