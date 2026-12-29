import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import type { Role } from "@prisma/client";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { canAccessProject } from "@/lib/rbac";

export { canAccessProject };

export const DEMO_USER_COOKIE = "taskflow_demo_email";
export const DEFAULT_DEMO_EMAIL = "admin@taskflow.io";

export interface AuthContext {
  userId: string;
  role: Role;
  email: string;
  name: string | null;
}

/**
 * Resolves the active user from Auth.js session if present, or falls back
 * seamlessly to the seeded demo account so visitors can try the app without logging in.
 */
export async function getActiveUser(): Promise<AuthContext | null> {
  const session = await auth();
  if (session?.user?.id) {
    const dbUser = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { id: true, role: true, email: true, name: true },
    });
    if (dbUser) {
      return {
        userId: dbUser.id,
        role: dbUser.role,
        email: dbUser.email,
        name: dbUser.name,
      };
    }
  }

  const cookieStore = await cookies();
  const preferredEmail =
    cookieStore.get(DEMO_USER_COOKIE)?.value || DEFAULT_DEMO_EMAIL;

  const demoUser =
    (await prisma.user.findUnique({
      where: { email: preferredEmail },
      select: { id: true, role: true, email: true, name: true },
    })) ??
    (await prisma.user.findFirst({
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
      select: { id: true, role: true, email: true, name: true },
    }));

  if (!demoUser) return null;

  return {
    userId: demoUser.id,
    role: demoUser.role,
    email: demoUser.email,
    name: demoUser.name,
  };
}

export async function getAuthContext(): Promise<
  { ok: true; ctx: AuthContext } | { ok: false; response: NextResponse }
> {
  const user = await getActiveUser();
  if (!user) {
    return {
      ok: false,
      response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
    };
  }

  return {
    ok: true,
    ctx: user,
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
