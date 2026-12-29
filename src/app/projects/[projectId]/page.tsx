import Link from "next/link";
import { notFound } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getActiveUser } from "@/lib/auth-helpers";
import { Navbar } from "@/components/navbar";
import { ProjectWorkspace } from "@/components/project-workspace";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ projectId: string }>;
};

export default async function ProjectDetailPage({ params }: PageProps) {
  const activeUser = await getActiveUser();
  if (!activeUser) {
    notFound();
  }

  const { projectId } = await params;
  const { userId, role } = activeUser;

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
        orderBy: { joinedAt: "asc" },
      },
      tasks: {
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
      },
      activityLogs: {
        include: {
          actor: {
            select: { id: true, name: true, email: true },
          },
        },
        orderBy: { createdAt: "desc" },
        take: 50,
      },
    },
  });

  if (!project) {
    notFound();
  }

  const isOwner = project.ownerId === userId;
  const isMember = project.members.some((m) => m.userId === userId);

  if (role !== "ADMIN" && !isOwner && !isMember) {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar user={activeUser} />
        <main className="flex flex-1 flex-col items-center justify-center px-4 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            403 - Access Denied
          </h1>
          <p className="mt-1.5 max-w-md text-sm text-slate-600">
            You are not a member of this project. Switch to Admin View or ask the
            project owner to invite you.
          </p>
          <Link
            href="/dashboard"
            className="mt-6 rounded-lg bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition"
          >
            Return to Dashboard
          </Link>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={activeUser} />
      <main className="flex-1">
        <ProjectWorkspace
          initialProject={project}
          currentUserId={userId}
          currentUserRole={role}
        />
      </main>
    </div>
  );
}
