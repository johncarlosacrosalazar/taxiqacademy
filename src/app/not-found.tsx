import Link from "next/link";
export default function NotFound() {
  return (
    <div className="container section">
      <div className="empty">
        <p className="eyebrow">A SMALL DETOUR</p>
        <h1>That page isn’t here.</h1>
        <p>Let’s find something worth learning.</p>
        <Link className="button" href="/courses">
          Explore courses ↗
        </Link>
      </div>
    </div>
  );
}
