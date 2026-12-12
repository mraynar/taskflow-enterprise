import { describe, it, expect } from "vitest";
import {
  createTaskSchema,
  isDateTodayOrFuture,
  isValidStatusTransition,
  MAGIC_BYTE_ERROR,
  MAX_FILE_SIZE_BYTES,
  validateAttachmentBuffer,
} from "@/lib/validations";
import { canAccessProject } from "@/lib/rbac";

describe("1. Sequential Status Transition Workflow", () => {
  it("allows adjacent transitions (TODO <-> IN_PROGRESS <-> DONE)", () => {
    expect(isValidStatusTransition("TODO", "IN_PROGRESS")).toBe(true);
    expect(isValidStatusTransition("IN_PROGRESS", "TODO")).toBe(true);
    expect(isValidStatusTransition("IN_PROGRESS", "DONE")).toBe(true);
    expect(isValidStatusTransition("DONE", "IN_PROGRESS")).toBe(true);
    expect(isValidStatusTransition("TODO", "TODO")).toBe(true);
  });

  it("blocks skipping statuses (TODO -> DONE and DONE -> TODO)", () => {
    expect(isValidStatusTransition("TODO", "DONE")).toBe(false);
    expect(isValidStatusTransition("DONE", "TODO")).toBe(false);
  });
});

describe("2. Due Date Validation", () => {
  it("accepts today and future dates", () => {
    const today = new Date();
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;

    const nextWeek = new Date();
    nextWeek.setDate(nextWeek.getDate() + 7);
    const futureStr = `${nextWeek.getFullYear()}-${String(nextWeek.getMonth() + 1).padStart(2, "0")}-${String(nextWeek.getDate()).padStart(2, "0")}`;

    expect(isDateTodayOrFuture(todayStr)).toBe(true);
    expect(isDateTodayOrFuture(futureStr)).toBe(true);

    const parsed = createTaskSchema.safeParse({
      title: "Valid Task",
      description: "Valid description",
      assigneeId: "user-1",
      dueDate: futureStr,
      priority: "HIGH",
    });
    expect(parsed.success).toBe(true);
  });

  it("rejects past dates (yesterday)", () => {
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = `${yesterday.getFullYear()}-${String(yesterday.getMonth() + 1).padStart(2, "0")}-${String(yesterday.getDate()).padStart(2, "0")}`;

    expect(isDateTodayOrFuture(yesterdayStr)).toBe(false);

    const parsed = createTaskSchema.safeParse({
      title: "Past Task",
      description: "Should fail",
      assigneeId: "user-1",
      dueDate: yesterdayStr,
      priority: "MEDIUM",
    });
    expect(parsed.success).toBe(false);
  });
});

describe("3. Attachment Magic-Byte & Size Validation", () => {
  it("accepts valid PDF, PNG, JPG, and DOCX signatures within 2MB", () => {
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x34]);
    expect(
      validateAttachmentBuffer(
        { name: "spec.pdf", type: "application/pdf", size: pdfBytes.length },
        pdfBytes
      )
    ).toEqual({ valid: true });

    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(
      validateAttachmentBuffer(
        { name: "diagram.png", type: "image/png", size: pngBytes.length },
        pngBytes
      )
    ).toEqual({ valid: true });

    const jpgBytes = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
    expect(
      validateAttachmentBuffer(
        { name: "photo.jpg", type: "image/jpeg", size: jpgBytes.length },
        jpgBytes
      )
    ).toEqual({ valid: true });

    const docxBytes = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00]);
    expect(
      validateAttachmentBuffer(
        {
          name: "report.docx",
          type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
          size: docxBytes.length,
        },
        docxBytes
      )
    ).toEqual({ valid: true });
  });

  it("rejects files exceeding 2 MB", () => {
    const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);
    const result = validateAttachmentBuffer(
      {
        name: "huge.pdf",
        type: "application/pdf",
        size: MAX_FILE_SIZE_BYTES + 1,
      },
      pdfBytes
    );
    expect(result.valid).toBe(false);
  });

  it("rejects spoofed .pdf with non-PDF magic bytes (e.g., ELF/EXE/shell)", () => {
    const spoofedBytes = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]); // MZ executable header
    const result = validateAttachmentBuffer(
      { name: "malware.pdf", type: "application/pdf", size: spoofedBytes.length },
      spoofedBytes
    );
    expect(result).toEqual({ valid: false, error: MAGIC_BYTE_ERROR });
  });
});

describe("4. Authorization Helper Logic (RBAC)", () => {
  it("allows ADMIN to access any project regardless of membership", () => {
    expect(canAccessProject("ADMIN", "admin-1", "owner-1", ["member-1"])).toBe(true);
  });

  it("allows MEMBER if they are the project owner or an active member", () => {
    expect(canAccessProject("MEMBER", "owner-1", "owner-1", [])).toBe(true);
    expect(canAccessProject("MEMBER", "member-1", "owner-1", ["member-1"])).toBe(true);
  });

  it("denies MEMBER who is neither owner nor member", () => {
    expect(canAccessProject("MEMBER", "outsider-1", "owner-1", ["member-1"])).toBe(false);
  });
});
