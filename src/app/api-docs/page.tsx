import { getActiveUser } from "@/lib/auth-helpers";
import { openApiSpec } from "@/app/api/openapi/route";
import { Navbar } from "@/components/navbar";
import { ApiDocsClient } from "@/components/api-docs-client";

export const dynamic = "force-dynamic";

export default async function ApiDocsPage() {
  const activeUser = await getActiveUser();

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
      {activeUser && <Navbar user={activeUser} />}
      <main className="flex-1">
        <ApiDocsClient endpoints={endpoints} specUrl="/api/openapi" />
      </main>
    </div>
  );
}
