"use client";

import { BookOpen, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function StudentLinks() {
  const pathname = usePathname();
  return (
    <>
      <Link href="/dashboard" aria-current={pathname === "/dashboard" ? "page" : undefined}>
        <BookOpen size={16} aria-hidden="true" />
        My learning
      </Link>
      <Link href="/profile" aria-current={pathname === "/profile" ? "page" : undefined}>
        <UserRound size={16} aria-hidden="true" />
        Profile
      </Link>
    </>
  );
}
