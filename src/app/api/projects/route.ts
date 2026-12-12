import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext } from "@/lib/auth-helpers";
import { createProjectSchema } from "@/lib/validations";

export async function GET() {
  const authResult = await getAuthContext();
  if (!authResult.ok) return authResult.response;

  const { userId, role } = authResult.ctx;

  const whereClause =
    role === "ADMIN"
      ? {}
      : {
          OR: [
            { ownerId: userId },
            { members: { some: { userId } } },
          ],
        };

  const projects = await prisma.project.findMany({
    where: whereClause,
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
        orderBy: { joinedAt: "asc" },
      },
      tasks: {
        select: { id: true, status: true, dueDate: true },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return NextResponse.json({ projects });
}

export async function POST(req: NextRequest) {
  const authResult = await getAuthContext();
  if (!authResult.ok) return authResult.response;

  const { userId } = authResult.ctx;

  try {
    const body = await req.json();
    const parsed = createProjectSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message ?? "Invalid project data",
          details: parsed.error.flatten().fieldErrors,
        },
        { status: 400 }
      );
    }

    const { name, description } = parsed.data;

    // Creator becomes ownerId and is automatically inserted into project_members
    const project = await prisma.$transaction(async (tx) => {
      const created = await tx.project.create({
        data: {
          name,
          description: description || null,
          ownerId: userId,
          members: {
            create: {
              userId,
            },
          },
          activityLogs: {
            create: {
              action: "PROJECT_CREATED",
              details: `Created project "${name}"`,
              actorId: userId,
            },
          },
        },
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
          tasks: {
            select: { id: true, status: true, dueDate: true },
          },
        },
      });
      return created;
    });

    return NextResponse.json({ project }, { status: 201 });
  } catch (error) {
    console.error("Create project error:", error);
    return NextResponse.json(
      { error: "Failed to create project" },
      { status: 500 }
    );
  }
}
