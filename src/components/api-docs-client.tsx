"use client";

import React, { useState } from "react";
import { Play, Loader2, ChevronDown, ChevronRight, FileCode2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface EndpointSpec {
  id: string;
  method: "GET" | "POST" | "PATCH" | "DELETE";
  path: string;
  tag: string;
  summary: string;
  defaultBody?: string;
  responses: Record<string, { description: string }>;
}

const METHOD_COLORS: Record<string, string> = {
  GET: "border border-sky-200 bg-sky-50 text-sky-800",
  POST: "border border-emerald-200 bg-emerald-50 text-emerald-800",
  PATCH: "border border-amber-200 bg-amber-50 text-amber-800",
  DELETE: "border border-rose-200 bg-rose-50 text-rose-800",
};

interface ApiDocsClientProps {
  endpoints: EndpointSpec[];
  specUrl: string;
}

export function ApiDocsClient({ endpoints, specUrl }: ApiDocsClientProps) {
  const [selectedTag, setSelectedTag] = useState<string>("ALL");
  const [expandedId, setExpandedId] = useState<string | null>(
    endpoints[1]?.id ?? endpoints[0]?.id ?? null
  );
  const [testPaths, setTestPaths] = useState<Record<string, string>>({});
  const [testBodies, setTestBodies] = useState<Record<string, string>>({});
  const [loadingId, setLoadingId] = useState<string | null>(null);
  const [results, setResults] = useState<
    Record<string, { status: number; durationMs: number; body: string }>
  >({});

  const tags = ["ALL", ...Array.from(new Set(endpoints.map((e) => e.tag)))];
  const visible =
    selectedTag === "ALL"
      ? endpoints
      : endpoints.filter((e) => e.tag === selectedTag);

  const handleExecute = async (ep: EndpointSpec) => {
    const targetUrl = testPaths[ep.id] ?? ep.path;
    const bodyText = testBodies[ep.id] ?? ep.defaultBody ?? "";
    setLoadingId(ep.id);
    const start = performance.now();

    try {
      const init: RequestInit = {
        method: ep.method,
        headers: { "Content-Type": "application/json" },
      };
      if (ep.method === "POST" || ep.method === "PATCH") {
        if (bodyText.trim()) {
          init.body = bodyText;
        }
      }

      const res = await fetch(targetUrl, init);
      const durationMs = Math.round(performance.now() - start);
      const contentType = res.headers.get("content-type") ?? "";
      let formatted = "";

      if (contentType.includes("application/json")) {
        const json = await res.json();
        formatted = JSON.stringify(json, null, 2);
      } else {
        formatted = `[Binary / ${contentType || "unknown"} (${res.headers.get("content-length") ?? "?"} bytes)]`;
      }

      setResults((prev) => ({
        ...prev,
        [ep.id]: { status: res.status, durationMs, body: formatted },
      }));
    } catch (err) {
      setResults((prev) => ({
        ...prev,
        [ep.id]: {
          status: 0,
          durationMs: Math.round(performance.now() - start),
          body: err instanceof Error ? err.message : "Network error",
        },
      }));
    } finally {
      setLoadingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900">
            Interactive API Explorer
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            OpenAPI 3.0.3 specification. Test endpoints live using your active session cookie.
          </p>
        </div>

        <a
          href={specUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-xs hover:bg-slate-50 transition"
        >
          <FileCode2 className="h-4 w-4 text-blue-600" />
          <span>View OpenAPI JSON</span>
        </a>
      </div>

      {/* Tag Filters */}
      <div className="mb-6 flex flex-wrap gap-2">
        {tags.map((tag) => (
          <button
            key={tag}
            type="button"
            onClick={() => setSelectedTag(tag)}
            className={cn(
              "rounded-full px-3.5 py-1.5 text-xs font-semibold transition",
              selectedTag === tag
                ? "bg-blue-600 text-white"
                : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
            )}
          >
            {tag}
          </button>
        ))}
      </div>

      {/* Endpoints Accordion */}
      <div className="space-y-3">
        {visible.map((ep) => {
          const isOpen = expandedId === ep.id;
          const result = results[ep.id];

          return (
            <div
              key={ep.id}
              className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs"
            >
              <button
                type="button"
                onClick={() => setExpandedId(isOpen ? null : ep.id)}
                className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left hover:bg-slate-50/70 transition"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={cn(
                      "w-16 shrink-0 rounded-md py-1 text-center text-xs font-bold",
                      METHOD_COLORS[ep.method]
                    )}
                  >
                    {ep.method}
                  </span>
                  <code className="truncate text-sm font-semibold text-slate-900">
                    {ep.path}
                  </code>
                  <span className="hidden md:inline truncate text-xs text-slate-500">
                    {ep.summary}
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                    {ep.tag}
                  </span>
                  {isOpen ? (
                    <ChevronDown className="h-4 w-4 text-slate-400" />
                  ) : (
                    <ChevronRight className="h-4 w-4 text-slate-400" />
                  )}
                </div>
              </button>

              {isOpen && (
                <div className="border-t border-slate-200 bg-slate-50 p-5">
                  <p className="mb-4 text-sm text-slate-700">{ep.summary}</p>

                  {/* Try It Out */}
                  <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <input
                        type="text"
                        value={testPaths[ep.id] ?? ep.path}
                        onChange={(e) =>
                          setTestPaths((prev) => ({
                            ...prev,
                            [ep.id]: e.target.value,
                          }))
                        }
                        aria-label="Request Path"
                        className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/20"
                      />
                      <button
                        type="button"
                        disabled={loadingId === ep.id}
                        onClick={() => handleExecute(ep)}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-700 disabled:opacity-60 transition"
                      >
                        {loadingId === ep.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Play className="h-3.5 w-3.5" />
                        )}
                        <span>Send Request</span>
                      </button>
                    </div>

                    {(ep.method === "POST" || ep.method === "PATCH") && (
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          JSON Request Body
                        </label>
                        <textarea
                          rows={5}
                          value={testBodies[ep.id] ?? ep.defaultBody ?? ""}
                          onChange={(e) =>
                            setTestBodies((prev) => ({
                              ...prev,
                              [ep.id]: e.target.value,
                            }))
                          }
                          className="w-full rounded-lg border border-slate-200 bg-slate-50 p-3 font-mono text-xs text-slate-900 outline-none focus:border-blue-600"
                        />
                      </div>
                    )}

                    {result && (
                      <div className="mt-3">
                        <div className="mb-1.5 flex items-center gap-3 text-xs tabular-nums">
                          <span
                            className={cn(
                              "rounded px-2 py-0.5 font-bold",
                              result.status >= 200 && result.status < 300
                                ? "border border-emerald-200 bg-emerald-50 text-emerald-800"
                                : "border border-rose-200 bg-rose-50 text-rose-800"
                            )}
                          >
                            HTTP {result.status}
                          </span>
                          <span className="text-slate-500">
                            {result.durationMs} ms
                          </span>
                        </div>
                        <pre className="max-h-72 overflow-auto rounded-lg border border-slate-200 bg-slate-900 p-3 font-mono text-xs text-slate-100">
                          {result.body}
                        </pre>
                      </div>
                    )}
                  </div>

                  {/* Documented Responses */}
                  <div className="mt-4 flex flex-wrap gap-2">
                    {Object.entries(ep.responses).map(([code, meta]) => (
                      <span
                        key={code}
                        className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] text-slate-700"
                      >
                        <strong className="font-mono">{code}</strong>: {meta.description}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
