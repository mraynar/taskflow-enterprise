import Link from "next/link";
import { ShieldAlert } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { getActiveUser } from "@/lib/auth-helpers";
import { Navbar } from "@/components/navbar";
import { AdminUsersClient } from "@/components/admin-users-client";

export const dynamic = "force-dynamic";

export default async function AdminUsersPage() {
  const activeUser = await getActiveUser();
  if (!activeUser) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-sm text-slate-600">
        Database is not seeded yet.
      </div>
    );
  }

  if (activeUser.role !== "ADMIN") {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar user={activeUser} />
        <main className="flex flex-1 flex-col items-center justify-center px-4 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            403 - Admin Access Required
          </h1>
          <p className="mt-1.5 max-w-md text-sm text-slate-600">
            Only administrators can access user management. Switch to Admin in
            the top navigation bar to preview this view.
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

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar user={activeUser} />
      <main className="flex-1">
        <AdminUsersClient
          initialUsers={users}
          currentUserId={activeUser.userId}
        />
      </main>
    </div>
  );
}
