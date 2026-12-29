import { prisma } from "@/lib/prisma";
import { getActiveUser } from "@/lib/auth-helpers";
import { Navbar } from "@/components/navbar";
import { DashboardClient } from "@/components/dashboard-client";

export const dynamic = "force-dynamic";

export default async function DashboardPage() {
  const activeUser = await getActiveUser();
  if (!activeUser) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center text-sm text-slate-600">
        Database is not seeded yet. Please run <code>npx prisma db seed</code>.
      </div>
    );
  }

  const { userId, role } = activeUser;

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
      <Navbar user={activeUser} />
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
