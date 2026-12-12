"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import {
  FolderKanban,
  ShieldCheck,
  LogOut,
  Users,
  FileCode2,
} from "lucide-react";
import { cn, getInitials } from "@/lib/utils";

interface NavbarProps {
  user: {
    name?: string | null;
    email?: string | null;
    role: "ADMIN" | "MEMBER";
  };
}

export function Navbar({ user }: NavbarProps) {
  const pathname = usePathname();
  const isProjects =
    pathname.startsWith("/dashboard") || pathname.startsWith("/projects");
  const isAdmin = pathname.startsWith("/admin");
  const isApiDocs = pathname.startsWith("/api-docs");

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <div className="flex h-full items-center gap-6">
          <Link
            href="/dashboard"
            className="flex items-center gap-2.5 font-semibold text-slate-900"
          >
            <Image
              src="/assets/Logo TaskFlow.jpeg"
              alt="TaskFlow Enterprise Logo"
              width={32}
              height={32}
              className="h-8 w-8 rounded-lg border border-slate-200 object-cover"
              priority
            />
            <div className="hidden sm:flex items-baseline gap-1.5">
              <span className="text-sm font-bold tracking-tight text-slate-900">
                TaskFlow
              </span>
              <span className="text-xs font-medium text-slate-500">
                Enterprise
              </span>
            </div>
          </Link>

          <nav className="flex h-full items-center gap-1">
            <Link
              href="/dashboard"
              className={cn(
                "flex h-full items-center gap-1.5 border-b-2 px-3 text-sm font-medium transition",
                isProjects
                  ? "border-blue-600 text-blue-700"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              )}
            >
              <FolderKanban className="h-4 w-4" />
              <span>Projects</span>
            </Link>

            {user.role === "ADMIN" && (
              <Link
                href="/admin/users"
                className={cn(
                  "flex h-full items-center gap-1.5 border-b-2 px-3 text-sm font-medium transition",
                  isAdmin
                    ? "border-blue-600 text-blue-700"
                    : "border-transparent text-slate-600 hover:text-slate-900"
                )}
              >
                <Users className="h-4 w-4" />
                <span>Admin Users</span>
              </Link>
            )}

            <Link
              href="/api-docs"
              className={cn(
                "hidden sm:flex h-full items-center gap-1.5 border-b-2 px-3 text-sm font-medium transition",
                isApiDocs
                  ? "border-blue-600 text-blue-700"
                  : "border-transparent text-slate-600 hover:text-slate-900"
              )}
            >
              <FileCode2 className="h-4 w-4" />
              <span>API Docs</span>
            </Link>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-full border border-slate-200 bg-slate-50 py-1 pl-1.5 pr-2.5">
            <div className="flex h-6 w-6 items-center justify-center rounded-full bg-blue-600 text-[11px] font-semibold text-white">
              {getInitials(user.name, user.email)}
            </div>
            <div className="hidden md:flex flex-col leading-none">
              <span className="text-xs font-semibold text-slate-900">
                {user.name ?? user.email}
              </span>
              <span className="mt-0.5 text-[10px] text-slate-500">
                {user.email}
              </span>
            </div>
            <span
              className={cn(
                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide",
                user.role === "ADMIN"
                  ? "border-blue-200 bg-blue-50 text-blue-700"
                  : "border-slate-200 bg-slate-100 text-slate-700"
              )}
            >
              {user.role === "ADMIN" && <ShieldCheck className="h-3 w-3" />}
              {user.role}
            </span>
          </div>

          <button
            type="button"
            onClick={() => signOut({ callbackUrl: "/login" })}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-xs hover:bg-slate-50 hover:text-rose-600 transition"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </div>
    </header>
  );
}
