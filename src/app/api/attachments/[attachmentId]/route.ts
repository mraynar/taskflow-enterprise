import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuthContext, verifyProjectAccess } from "@/lib/auth-helpers";
import { deleteStoredFile, readStoredFile } from "@/lib/storage";

type RouteContext = {
  params: Promise<{ attachmentId: string }>;
};

export async function GET(_req: NextRequest, context: RouteContext) {
  const authResult = await getAuthContext();
  if (!authResult.ok) return authResult.response;

  const { attachmentId } = await context.params;

  const attachment = await prisma.attachment.findUnique({
    where: { id: attachmentId },
    include: {
      task: {
        select: { projectId: true },
      },
    },
  });

  if (!attachment) {
    return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
  }

  const access = await verifyProjectAccess(
    attachment.task.projectId,
    authResult.ctx.userId,
    authResult.ctx.role
  );
  if (!access.ok) return access.response;

  try {
    const fileBuffer = await readStoredFile(attachment.storedPath);
    const safeFileName = attachment.fileName.replace(/"/g, "");

    return new NextResponse(new Uint8Array(fileBuffer), {
      status: 200,
      headers: {
        "Content-Type": attachment.mimeType,
        "Content-Length": String(fileBuffer.byteLength),
        "Content-Disposition": `attachment; filename="${safeFileName}"`,
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("Download attachment error:", error);
    return NextResponse.json(
      { error: "Stored file could not be read" },
      { status: 404 }
    );
  }
}

export async function DELETE(_req: NextRequest, context: RouteContext) {
  const authResult = await getAuthContext();
  if (!authResult.ok) return authResult.response;

  const { attachmentId } = await context.params;

  const attachment = await prisma.attachment.findUnique({
    where: { id: attachmentId },
    include: {
      task: {
        select: { projectId: true },
      },
    },
  });

  if (!attachment) {
    return NextResponse.json({ error: "Attachment not found" }, { status: 404 });
  }

  const access = await verifyProjectAccess(
    attachment.task.projectId,
    authResult.ctx.userId,
    authResult.ctx.role
  );
  if (!access.ok) return access.response;

  if (
    authResult.ctx.role !== "ADMIN" &&
    !access.isOwner &&
    attachment.uploadedById !== authResult.ctx.userId
  ) {
    return NextResponse.json(
      { error: "Forbidden: Only the uploader, project owner, or Admin can delete this attachment" },
      { status: 403 }
    );
  }

  await prisma.attachment.delete({ where: { id: attachmentId } });
  await deleteStoredFile(attachment.storedPath);

  return NextResponse.json({ message: "Attachment deleted" });
}
