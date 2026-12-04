"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "./actions";

export function CouponForm({
  courses,
}: {
  courses: { id: string; title: string }[];
}) {
  const router = useRouter();
  const retry = useRef<{ payload: string; id: string }>(undefined);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  return (
    <section
      className="panel stack admin-coupon-form"
      aria-labelledby="coupon-form-heading"
    >
      <h2 id="coupon-form-heading">Create a coupon</h2>
      <form
        method="post"
        onSubmit={async (event) => {
          event.preventDefault();
          const form = event.currentTarget;
          const values = new FormData(form);
          const code = String(values.get("code")).trim().toUpperCase();
          const expiry = String(values.get("expiresAt") ?? "");
          const limit = values.get("maxRedemptions");
          setBusy(true);
          setError("");
          setNotice("");
          try {
            const payload = {
              code,
              discountType: values.get("discountType"),
              amount: values.get("amount"),
              courseId: values.get("courseId"),
              expiresAt: expiry ? new Date(expiry).toISOString() : undefined,
              maxRedemptions: limit ? Number(limit) : undefined,
            };
            const serialized = JSON.stringify(payload);
            if (retry.current?.payload !== serialized)
              retry.current = { payload: serialized, id: crypto.randomUUID() };
            await api("coupons", { ...payload, requestId: retry.current.id });
            retry.current = undefined;
            form.reset();
            setNotice(`Coupon ${code} created.`);
            router.replace("/admin?tab=coupons", { scroll: false });
            router.refresh();
          } catch (error) {
            setError(
              error instanceof Error
                ? error.message
                : "Could not create the coupon.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <fieldset disabled={busy} className="stack">
          <div className="admin-coupon-fields">
            <label>
              Coupon code
              <input
                name="code"
                placeholder="e.g. WELCOME20"
                required
                minLength={2}
                maxLength={40}
                pattern="[A-Za-z0-9][A-Za-z0-9\-]{1,39}"
                autoComplete="off"
              />
            </label>
            <label>
              Eligible course
              <select name="courseId">
                <option value="">All courses</option>
                {courses.map((course) => (
                  <option value={course.id} key={course.id}>
                    {course.title}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Discount type
              <select name="discountType">
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed amount (USD)</option>
              </select>
            </label>
            <label>
              Discount amount
              <input
                name="amount"
                type="number"
                step="0.01"
                min="0.01"
                required
              />
            </label>
            <label>
              Usage limit (optional)
              <input
                name="maxRedemptions"
                type="number"
                min="1"
                max="1000000"
                placeholder="Unlimited"
              />
            </label>
            <label>
              Expiration (optional, local time)
              <input name="expiresAt" type="datetime-local" />
            </label>
          </div>
          <div className="row">
            <button className="button small-button" type="submit">
              {busy ? "Creating…" : "Create coupon"}
            </button>
            {notice && (
              <span className="small" role="status">
                {notice}
              </span>
            )}
          </div>
          {error && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </fieldset>
      </form>
    </section>
  );
}
