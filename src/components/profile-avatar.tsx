import Image from "next/image";
import { ShieldCheck } from "lucide-react";

export function ProfileAvatar({
  name,
  photo,
  administrator = false,
  size,
}: {
  name: string;
  photo: string | null;
  administrator?: boolean;
  size: number;
}) {
  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0])
    .join("")
    .toUpperCase();
  return (
    <span
      className="profile-avatar"
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      {photo ? (
        <Image src={photo} alt="" width={size} height={size} unoptimized />
      ) : administrator ? (
        <ShieldCheck size={Math.round(size * 0.56)} />
      ) : (
        initials || "?"
      )}
    </span>
  );
}
