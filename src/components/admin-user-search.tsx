"use client";

import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { useEffect, useRef, useState, useTransition } from "react";

export function AdminUserSearch({ query }: { query: string }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const composing = useRef(false);
  const [draft, setDraft] = useState(query);
  const [pending, startTransition] = useTransition();

  useEffect(() => () => clearTimeout(timer.current), []);

  function search(value: string) {
    clearTimeout(timer.current);
    const params = new URLSearchParams({ tab: "users" });
    if (value.trim()) params.set("userSearch", value.trim());
    startTransition(() => router.replace(`/admin?${params}`, { scroll: false }));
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
      <label className="admin-user-search-field">
        <span className="sr-only">Search users by name or email</span>
        <Search size={16} aria-hidden="true" />
        <input
          ref={input}
          type="search"
          name="userSearch"
          value={draft}
          placeholder="Search by name or email"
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
      </label>
      <button type="submit" className="button admin-user-search-submit">
        Search
      </button>
      {(draft || query) && (
        <button
          type="button"
          className="admin-user-search-clear"
          onClick={() => {
            setDraft("");
            search("");
            input.current?.focus();
          }}
        >
          Clear search
        </button>
      )}
      <span className="sr-only" role="status">
        {pending ? "Searching users" : ""}
      </span>
    </form>
  );
}
