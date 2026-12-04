"use client";

import Link from "next/link";
import { useState } from "react";
import {
  BookOpen,
  ClipboardList,
  Users,
  GraduationCap,
  Activity,
  ArrowUpRight,
  ChevronRight,
  ShieldCheck,
  Menu,
  X,
  Settings2,
  ChartNoAxesCombined,
  TicketPercent,
  Mail,
} from "lucide-react";

const sections = [
  { id: "courses", label: "Courses", icon: BookOpen },
  { id: "applications", label: "Applications", icon: ClipboardList },
  { id: "users", label: "Users", icon: Users },
  { id: "enrollments", label: "Enrollments", icon: GraduationCap },
  { id: "progress", label: "Progress & grades", icon: ChartNoAxesCombined },
  { id: "activity", label: "Activity log", icon: Activity },
  { id: "mail", label: "Mail log", icon: Mail },
  { id: "coupons", label: "Coupons", icon: TicketPercent },
  { id: "settings", label: "Settings", icon: Settings2 },
];

export function AdminSidebar({
  active,
  pending,
  name,
}: {
  active: string;
  pending: number;
  name: string;
}) {
  const [open, setOpen] = useState(false);
  return (
    <aside className="admin-sidebar" aria-label="Administration sidebar">
      <div className="admin-sidebar-heading">
        <span className="admin-workspace-icon">
          <ShieldCheck size={21} aria-hidden="true" />
        </span>
        <div>
          <strong>Academy workspace</strong>
          <span>Administration</span>
        </div>
        <button
          type="button"
          className="admin-menu-toggle"
          aria-expanded={open}
          aria-controls="admin-navigation"
          aria-label={open ? "Close admin menu" : "Open admin menu"}
          onClick={() => setOpen(!open)}
        >
          {open ? <X size={20} /> : <Menu size={20} />}
        </button>
      </div>
      <div
        id="admin-navigation"
        className={`admin-navigation ${open ? "is-open" : ""}`}
      >
        <p className="admin-nav-label">MANAGE YOUR ACADEMY</p>
        <nav className="admin-side-nav" aria-label="Admin sections">
          {sections.map(({ id, label, icon: Icon }) => (
            <Link
              key={id}
              href={`/admin?tab=${id}`}
              className={active === id ? "is-active" : ""}
              aria-current={active === id ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              <Icon size={18} strokeWidth={1.7} aria-hidden="true" />
              <span>{label}</span>
              {id === "applications" && pending > 0 ? (
                <span
                  className="admin-nav-count"
                  aria-label={`${pending} pending applications`}
                >
                  {pending}
                </span>
              ) : active === id ? (
                <ChevronRight
                  className="admin-nav-arrow"
                  size={15}
                  aria-hidden="true"
                />
              ) : null}
            </Link>
          ))}
        </nav>
        <div className="admin-sidebar-shortcuts">
          <p className="admin-nav-label">QUICK LINKS</p>
          <Link href="/instructor">
            <BookOpen size={16} aria-hidden="true" />
            Instructor studio
            <ArrowUpRight size={14} aria-hidden="true" />
          </Link>
          <Link href="/courses">
            <ArrowUpRight size={16} aria-hidden="true" />
            View course catalog
          </Link>
        </div>
        <Link className="admin-sidebar-account" href="/settings">
          <span className="admin-account-avatar">{name.slice(0, 1)}</span>
          <span>
            <strong>{name}</strong>
            <small>Administrator</small>
          </span>
          <Settings2 size={17} aria-hidden="true" />
          <span className="sr-only">Account settings</span>
        </Link>
      </div>
    </aside>
  );
}
