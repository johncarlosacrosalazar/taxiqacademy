import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "./auth";
import { db } from "./db";
export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export async function getIdentity() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) return null;
  const impersonatedBy = session.session.impersonatedBy;
  const user = await db.user.findUnique({
    where: { id: session.user.id, deletedAt: null },
  });
  if (!user) return null;
  if (impersonatedBy) {
    const admin = await db.user.findUnique({
      where: { id: impersonatedBy, deletedAt: null, roles: { has: "ADMIN" } },
      select: { id: true },
    });
    if (!admin || user.roles.includes("ADMIN")) return null;
  }
  return { user, impersonating: Boolean(impersonatedBy) };
}
export async function getUser() {
  return (await getIdentity())?.user ?? null;
}
export async function requireUser() {
  const user = await getUser();
  if (!user) throw new AppError(401, "Please sign in to continue.");
  return user;
}
export async function pageUser(role?: string) {
  const user = await getUser();
  if (!user) redirect("/login");
  if (role && !user.roles.includes(role) && !user.roles.includes("ADMIN"))
    redirect("/dashboard");
  return user;
}
export function requireRole(user: { roles: string[] }, role: string) {
  if (!user.roles.includes(role) && !user.roles.includes("ADMIN"))
    throw new AppError(403, "You do not have permission for this action.");
}
