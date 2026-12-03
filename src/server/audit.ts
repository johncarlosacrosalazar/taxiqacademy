import type { Prisma } from "@/generated/prisma/client";

export async function recordActivity(
  client: Pick<Prisma.TransactionClient, "auditLog">,
  data: Pick<
    Prisma.AuditLogUncheckedCreateInput,
    "actorId" | "action" | "targetId" | "subjectId" | "detail"
  >,
) {
  await client.auditLog.create({ data });
}
