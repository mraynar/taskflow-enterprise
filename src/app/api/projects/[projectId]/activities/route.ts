import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext, verifyProjectAccess } from "@/lib/auth-helpers";

type RouteContext = {
  params: Promise<{ projectId: string }>;
};

export async function GET(_req: NextRequest, context: RouteContext) {
  const authResult = await getAuthContext();
  if (!authResult.ok) return authResult.response;

  const { projectId } = await context.params;
  const access = await verifyProjectAccess(
    projectId,
    authResult.ctx.userId,
    authResult.ctx.role
  );
  if (!access.ok) return access.response;

  const activityLogs = await prisma.activityLog.findMany({
    where: { projectId },
    include: {
      actor: {
        select: { id: true, name: true, email: true },
      },
    },
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  return NextResponse.json({ activityLogs });
}
