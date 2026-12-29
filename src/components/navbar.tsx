"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  FolderKanban,
  ShieldCheck,
  Users,
  FileCode2,
  Loader2,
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
  const router = useRouter();
  const [switching, setSwitching] = useState(false);

  const isProjects =
    pathname.startsWith("/dashboard") || pathname.startsWith("/projects");
  const isAdmin = pathname.startsWith("/admin");
  const isApiDocs = pathname.startsWith("/api-docs");

  const handleSwitchDemoAccount = async (email: string) => {
    if (email === user.email || switching) return;
    setSwitching(true);
    try {
      await fetch("/api/demo-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      router.refresh();
    } finally {
      setSwitching(false);
    }
  };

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
              alt="TaskFlow Enterprise"
              width={32}
              height={32}
              className="rounded-lg border border-slate-100 object-contain"
              priority
            />
            <span className="hidden sm:inline font-semibold text-slate-900 tracking-tight">
              TaskFlow Enterprise
            </span>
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

          <div className="flex items-center gap-1.5">
            {switching && <Loader2 className="h-3.5 w-3.5 animate-spin text-blue-600" />}
            <select
              aria-label="Switch active demo role"
              disabled={switching}
              value={user.email ?? "admin@taskflow.io"}
              onChange={(e) => handleSwitchDemoAccount(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 shadow-xs outline-none hover:bg-slate-50 focus:border-blue-600"
            >
              <option value="admin@taskflow.io">Preview: Admin</option>
              <option value="raynar@taskflow.io">Preview: Member (Raynar)</option>
              <option value="budi@taskflow.io">Preview: Member (Budi)</option>
            </select>
          </div>
        </div>
      </div>
    </header>
  );
}
