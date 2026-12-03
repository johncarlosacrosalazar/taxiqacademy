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
export async function getUser() {
  const session = await auth.api.getSession({ headers: await headers() });
  return session
    ? db.user.findUnique({ where: { id: session.user.id } })
    : null;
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
