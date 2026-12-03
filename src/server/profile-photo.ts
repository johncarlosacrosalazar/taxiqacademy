export function profilePhotoSource(photo: Uint8Array | null) {
  return photo
    ? "data:image/webp;base64," + Buffer.from(photo).toString("base64")
    : null;
}
