import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Navbar } from "@/components/navbar";
import { DashboardClient } from "@/components/dashboard-client";

export default async function DashboardPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  const { id: userId, role } = session.user;

  const projects = await prisma.project.findMany({
    where:
      role === "ADMIN"
        ? {}
        : {
            OR: [{ ownerId: userId }, { members: { some: { userId } } }],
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
        orderBy: { joinedAt: "asc" },
      },
      tasks: {
        select: { id: true, status: true, dueDate: true },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={session.user} />
      <main className="flex-1">
        <DashboardClient
          initialProjects={projects}
          currentUserId={userId}
          currentUserRole={role}
        />
      </main>
    </div>
  );
}
