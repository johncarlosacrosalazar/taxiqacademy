import sharp from "sharp";
import { AppError, requireUser } from "@/server/access";
import { recordActivity } from "@/server/audit";
import { db } from "@/server/db";
import { isTrustedOrigin } from "@/server/origins";

export const runtime = "nodejs";

const maxBytes = 3 * 1024 * 1024;
const allowedFormats = ["jpeg", "png", "webp"];

async function readPhoto(request: Request) {
  if (!request.body) throw new AppError(400, "Choose a profile photo.");
  if (Number(request.headers.get("content-length")) > maxBytes)
    throw new AppError(413, "Choose a photo that is 3 MB or smaller.");

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > maxBytes) {
        await reader.cancel();
        throw new AppError(413, "Choose a photo that is 3 MB or smaller.");
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }

  try {
    const image = sharp(Buffer.concat(chunks, size), {
      limitInputPixels: 25_000_000,
    });
    const { format, pages } = await image.metadata();
    if (!format || !allowedFormats.includes(format) || (pages ?? 1) > 1)
      throw new Error("Unsupported image format");
    return await image
      .rotate()
      .resize(256, 256, { fit: "cover" })
      .webp({ quality: 80 })
      .toBuffer();
  } catch {
    throw new AppError(400, "Choose a valid, still JPG, PNG, or WebP photo.");
  }
}

async function updatePhoto(request: Request) {
  try {
    if (!isTrustedOrigin(request.headers.get("origin")))
      throw new AppError(403, "Invalid request origin.");
    const user = await requireUser();
    const photo = request.method === "PUT" ? await readPhoto(request) : null;
    await db.$transaction(async (tx) => {
      const updated = await tx.user.updateMany({
        where: {
          id: user.id,
          ...(photo ? {} : { profilePhoto: { not: null } }),
        },
        data: { profilePhoto: photo ? new Uint8Array(photo) : null },
      });
      if (updated.count)
        await recordActivity(tx, {
          actorId: user.id,
          targetId: user.id,
          action: photo ? "PROFILE_PHOTO_UPDATED" : "PROFILE_PHOTO_REMOVED",
        });
    });
    return new Response(null, { status: 204 });
  } catch (error) {
    if (error instanceof AppError)
      return Response.json({ error: error.message }, { status: error.status });
    console.error(
      "Profile photo update failed",
      error instanceof Error ? error.name : "Unknown",
    );
    return Response.json(
      { error: "Could not update your photo." },
      { status: 500 },
    );
  }
}

export const PUT = updatePhoto;
export const DELETE = updatePhoto;
