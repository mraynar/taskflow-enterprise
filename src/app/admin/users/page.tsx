import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import { Navbar } from "@/components/navbar";
import { AdminUsersClient } from "@/components/admin-users-client";

export default async function AdminUsersPage() {
  const session = await auth();
  if (!session?.user?.id) {
    redirect("/login");
  }

  if (session.user.role !== "ADMIN") {
    return (
      <div className="min-h-screen flex flex-col">
        <Navbar user={session.user} />
        <main className="flex flex-1 flex-col items-center justify-center px-4 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600">
            <ShieldAlert className="h-7 w-7" />
          </div>
          <h1 className="text-xl font-bold text-slate-900">
            403 - Admin Access Required
          </h1>
          <p className="mt-1.5 max-w-md text-sm text-slate-600">
            Only administrators can access user management.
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
      <Navbar user={session.user} />
      <main className="flex-1">
        <AdminUsersClient
          initialUsers={users}
          currentUserId={session.user.id}
        />
      </main>
    </div>
  );
}
