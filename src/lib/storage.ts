import path from "node:path";
import fs from "node:fs/promises";
import crypto from "node:crypto";
import { validateAttachmentBuffer } from "@/lib/validations";

export const UPLOAD_ROOT = path.resolve(process.cwd(), "storage", "uploads");
export const RUNTIME_UPLOAD_ROOT =
  process.env.VERCEL === "1"
    ? path.join("/tmp", "taskflow-uploads")
    : UPLOAD_ROOT;

export async function ensureUploadDir(): Promise<void> {
  await fs.mkdir(RUNTIME_UPLOAD_ROOT, { recursive: true });
}

export class InvalidFileSignatureError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidFileSignatureError";
  }
}

export async function saveUploadedFile(file: File): Promise<{
  storedPath: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}> {
  const arrayBuffer = await file.arrayBuffer();
  const buffer = new Uint8Array(arrayBuffer);

  const validation = validateAttachmentBuffer(
    { name: file.name, type: file.type, size: file.size },
    buffer
  );
  if (!validation.valid) {
    throw new InvalidFileSignatureError(validation.error);
  }

  await ensureUploadDir();

  const originalName = path.basename(file.name).replace(/[^\w.\-() ]+/g, "_");
  const ext = path.extname(originalName).toLowerCase();
  const storedFileName = `${crypto.randomUUID()}${ext}`;
  const absolutePath = path.join(RUNTIME_UPLOAD_ROOT, storedFileName);

  // Guard against any path traversal
  if (!absolutePath.startsWith(RUNTIME_UPLOAD_ROOT + path.sep)) {
    throw new Error("Invalid file storage path");
  }

  await fs.writeFile(absolutePath, buffer);

  return {
    storedPath: storedFileName,
    fileName: originalName || storedFileName,
    mimeType: file.type,
    sizeBytes: file.size,
  };
}

export async function readStoredFile(storedPath: string): Promise<Buffer> {
  const safeName = path.basename(storedPath);
  const runtimePath = path.join(RUNTIME_UPLOAD_ROOT, safeName);

  if (!runtimePath.startsWith(RUNTIME_UPLOAD_ROOT + path.sep)) {
    throw new Error("Invalid file path");
  }

  try {
    return await fs.readFile(runtimePath);
  } catch {
    const bundledPath = path.join(UPLOAD_ROOT, safeName);
    if (!bundledPath.startsWith(UPLOAD_ROOT + path.sep)) {
      throw new Error("Invalid file path");
    }
    return fs.readFile(bundledPath);
  }
}

export async function deleteStoredFile(storedPath: string): Promise<void> {
  try {
    const safeName = path.basename(storedPath);
    const runtimePath = path.join(RUNTIME_UPLOAD_ROOT, safeName);
    if (runtimePath.startsWith(RUNTIME_UPLOAD_ROOT + path.sep)) {
      await fs.unlink(runtimePath);
    }
  } catch {
    // Ignore if file was already removed or on read-only serverless bundle
  }
}
