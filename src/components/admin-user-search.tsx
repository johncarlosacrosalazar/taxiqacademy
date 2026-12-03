"use client";

import { useRouter } from "next/navigation";
import { ArrowRight, ChevronDown, Search, X } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";

export function AdminUserSearch({
  query,
  role,
  status,
}: {
  query: string;
  role: string;
  status: string;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const composing = useRef(false);
  const [draft, setDraft] = useState(query);
  const [selectedRole, setSelectedRole] = useState(role);
  const [selectedStatus, setSelectedStatus] = useState(status);
  const [pending, startTransition] = useTransition();

  useEffect(() => () => clearTimeout(timer.current), []);

  function search(
    value: string,
    nextRole = selectedRole,
    nextStatus = selectedStatus,
  ) {
    clearTimeout(timer.current);
    const params = new URLSearchParams({ tab: "users" });
    if (value.trim()) params.set("userSearch", value.trim());
    if (nextRole) params.set("userRole", nextRole);
    if (nextStatus) params.set("userStatus", nextStatus);
    startTransition(() =>
      router.replace(`/admin?${params}`, { scroll: false }),
    );
  }

  function scheduleSearch(value: string) {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => search(value), 300);
  }

  return (
    <form
      action="/admin"
      role="search"
      aria-label="User directory"
      className="admin-user-search"
      onSubmit={(event) => {
        event.preventDefault();
        if (!composing.current) search(draft);
      }}
    >
      <input type="hidden" name="tab" value="users" />
      <div className="admin-user-search-field">
        <label htmlFor="admin-user-query">Search users</label>
        <div className="admin-user-search-control">
          <Search size={17} aria-hidden="true" />
          <input
            id="admin-user-query"
            ref={input}
            type="search"
            name="userSearch"
            value={draft}
            placeholder="Name or email"
            maxLength={254}
            onChange={(event) => {
              const value = event.currentTarget.value;
              setDraft(value);
              if (!composing.current) scheduleSearch(value);
            }}
            onCompositionStart={() => {
              composing.current = true;
              clearTimeout(timer.current);
            }}
            onCompositionEnd={(event) => {
              composing.current = false;
              scheduleSearch(event.currentTarget.value);
            }}
          />
          <button type="submit" aria-label="Search users" title="Search users">
            <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      </div>
      <div className="admin-user-filters">
        <label className="admin-user-filter">
          Role
          <span className="admin-user-select">
            <select
              name="userRole"
              value={selectedRole}
              onChange={(event) => {
                const value = event.currentTarget.value;
                setSelectedRole(value);
                search(draft, value);
              }}
            >
              <option value="">All roles</option>
              <option value="STUDENT">Student</option>
              <option value="INSTRUCTOR">Instructor</option>
              <option value="ADMIN">Admin</option>
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </span>
        </label>
        <label className="admin-user-filter">
          Account status
          <span className="admin-user-select">
            <select
              name="userStatus"
              value={selectedStatus}
              onChange={(event) => {
                const value = event.currentTarget.value;
                setSelectedStatus(value);
                search(draft, selectedRole, value);
              }}
            >
              <option value="">All statuses</option>
              <option value="active">Active</option>
              <option value="deleted">Soft-deleted</option>
            </select>
            <ChevronDown size={15} aria-hidden="true" />
          </span>
        </label>
      </div>
      {(draft || query || selectedRole || selectedStatus || role || status) && (
        <button
          type="button"
          className="admin-user-search-clear"
          onClick={() => {
            setDraft("");
            setSelectedRole("");
            setSelectedStatus("");
            search("", "", "");
            input.current?.focus();
          }}
        >
          <X size={14} aria-hidden="true" /> Clear all
        </button>
      )}
      <span className="sr-only" role="status">
        {pending ? "Searching users" : ""}
      </span>
    </form>
  );
}
