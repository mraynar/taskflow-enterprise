import type { Role } from "@prisma/client";

export function canAccessProject(
  role: Role,
  userId: string,
  ownerId: string,
  memberUserIds: string[]
): boolean {
  if (role === "ADMIN") return true;
  if (ownerId === userId) return true;
  return memberUserIds.includes(userId);
}
