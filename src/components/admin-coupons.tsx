import Link from "next/link";
import { ActionButton } from "./actions";
import { CouponForm } from "./coupon-form";
import { db } from "@/server/db";
import { listAcademyCoupons, promotionIdSchema } from "@/server/coupons";
import { getPaymentSettings } from "@/server/payment-settings";

const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});

export async function AdminCoupons({ cursor }: { cursor?: string }) {
  const config = await getPaymentSettings();
  const settingsLink = (
    <Link className="outline-button small-button" href="/admin?tab=settings">
      Payment settings
    </Link>
  );
  if (!config.stripeReady) {
    return (
      <section className="panel stack">
        <p>
          Configure Stripe in payment settings to create and manage coupons.
        </p>
        <div>{settingsLink}</div>
      </section>
    );
  }
  const after = promotionIdSchema.safeParse(cursor).data;
  const [courses, page] = await Promise.all([
    db.course.findMany({
      where: { status: "PUBLISHED", publishedRevision: { isNot: null } },
      select: { id: true, publishedRevision: { select: { title: true } } },
    }),
    listAcademyCoupons(config.secretKey, after).catch(() => null),
  ]);
  const choices = courses
    .map((course) => ({
      id: course.id,
      title: course.publishedRevision?.title ?? "Untitled course",
    }))
    .sort((a, b) => a.title.localeCompare(b.title));
  return (
    <div className="stack">
      {(config.checkoutMode !== "stripe" || !config.allowPromotionCodes) && (
        <section className="panel admin-coupon-notice">
          <p>
            Enable Stripe Checkout and allow coupon codes in payment settings to
            accept codes from learners.
          </p>
          {settingsLink}
        </section>
      )}
      <CouponForm courses={choices} />
      <section aria-labelledby="coupon-list-heading">
        <div className="admin-list-heading">
          <h2 id="coupon-list-heading">Coupon codes</h2>
          <span>{config.live ? "Stripe live mode" : "Stripe test mode"}</span>
        </div>
        {page ? (
          <>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Discount</th>
                    <th>Course</th>
                    <th>Uses</th>
                    <th>Expires (UTC)</th>
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {page.coupons.length === 0 && (
                    <tr>
                      <td colSpan={7}>
                        {after || page.next
                          ? "No academy coupons on this page."
                          : "No coupons yet."}
                      </td>
                    </tr>
                  )}
                  {page.coupons.map((promotion) => {
                    const coupon = promotion.promotion.coupon;
                    const discount =
                      coupon && typeof coupon === "object"
                        ? coupon.percent_off != null
                          ? `${coupon.percent_off}%`
                          : coupon.amount_off != null
                            ? usd.format(coupon.amount_off / 100)
                            : "—"
                        : "—";
                    return (
                      <tr key={promotion.id}>
                        <td>
                          <strong>{promotion.code}</strong>
                        </td>
                        <td>{discount}</td>
                        <td>
                          {promotion.metadata?.course_title || "All courses"}
                        </td>
                        <td>
                          {promotion.times_redeemed}
                          {promotion.max_redemptions
                            ? ` / ${promotion.max_redemptions}`
                            : ""}
                        </td>
                        <td>
                          {promotion.expires_at
                            ? new Date(promotion.expires_at * 1000)
                                .toISOString()
                                .slice(0, 16)
                                .replace("T", " ")
                            : "—"}
                        </td>
                        <td>
                          <span
                            className="admin-enrollment-status"
                            data-status={
                              promotion.active ? "ACTIVE" : undefined
                            }
                          >
                            {promotion.active ? "Active" : "Inactive"}
                          </span>
                        </td>
                        <td>
                          {promotion.active && (
                            <ActionButton
                              path={`coupons/${promotion.id}/deactivate`}
                              className="outline-button small-button danger-button"
                              confirmMessage={`Deactivate ${promotion.code} in Stripe?`}
                            >
                              Deactivate
                            </ActionButton>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="row">
              {after && <Link href="/admin?tab=coupons">First page</Link>}
              {page.next && (
                <Link
                  href={`/admin?tab=coupons&couponAfter=${encodeURIComponent(page.next)}`}
                >
                  Next page
                </Link>
              )}
            </div>
          </>
        ) : (
          <p className="error">
            Could not load coupons from Stripe. Check the API key and its coupon
            and promotion code permissions.
          </p>
        )}
      </section>
    </div>
  );
}
