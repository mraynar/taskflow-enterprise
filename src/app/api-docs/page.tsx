import { auth } from "@/auth";
import { openApiSpec } from "@/app/api/openapi/route";
import { Navbar } from "@/components/navbar";
import { ApiDocsClient } from "@/components/api-docs-client";
import Link from "next/link";

export default async function ApiDocsPage() {
  const session = await auth();

  const endpoints: Array<{
    id: string;
    method: "GET" | "POST" | "PATCH" | "DELETE";
    path: string;
    tag: string;
    summary: string;
    defaultBody?: string;
    responses: Record<string, { description: string }>;
  }> = [];

  for (const [pathKey, methods] of Object.entries(openApiSpec.paths)) {
    for (const [methodKey, op] of Object.entries(
      methods as Record<
        string,
        {
          tags: string[];
          summary: string;
          requestBody?: {
            content?: { "application/json"?: { example?: unknown } };
          };
          responses: Record<string, { description: string }>;
        }
      >
    )) {
      const upper = methodKey.toUpperCase() as "GET" | "POST" | "PATCH" | "DELETE";
      const example = op.requestBody?.content?.["application/json"]?.example;
      endpoints.push({
        id: `${upper}-${pathKey}`,
        method: upper,
        path: pathKey,
        tag: op.tags[0] ?? "General",
        summary: op.summary,
        defaultBody: example ? JSON.stringify(example, null, 2) : undefined,
        responses: op.responses,
      });
    }
  }

  return (
    <div className="min-h-screen flex flex-col">
      {session?.user ? (
        <Navbar user={session.user} />
      ) : (
        <header className="border-b border-slate-200 bg-white px-6 py-3">
          <div className="mx-auto flex max-w-6xl items-center justify-between">
            <span className="text-sm font-bold text-slate-900">
              TaskFlow Enterprise | API Docs
            </span>
            <Link
              href="/login"
              className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700"
            >
              Sign In to Test Protected Endpoints
            </Link>
          </div>
        </header>
      )}
      <main className="flex-1">
        <ApiDocsClient endpoints={endpoints} specUrl="/api/openapi" />
      </main>
    </div>
  );
}
