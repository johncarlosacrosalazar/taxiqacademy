import Link from "next/link";
import { pageUser } from "@/server/access";
import { PageHeading } from "@/components/ui";
import { SettingsForm } from "@/components/settings-form";
export default async function Settings() {
  const user = await pageUser();
  return (
    <div className="container narrow section">
      <PageHeading eyebrow="ACCOUNT" title="Make yourself at home." />
      <div className="panel">
        <h2>Your profile</h2>
        <p className="muted small">{user.email}</p>
        <SettingsForm name={user.name} />
      </div>
      <div className="panel">
        <h2>Account security</h2>
        <p className="muted small">
          Resetting your password signs out your other sessions.
        </p>
        <Link href="/forgot-password" className="outline-button">
          Reset password
        </Link>
      </div>
    </div>
  );
}
