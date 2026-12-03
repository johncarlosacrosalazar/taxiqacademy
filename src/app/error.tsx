"use client";
export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <div className="container section">
      <div className="empty">
        <h1>A pause in the journey.</h1>
        <p>We couldn’t load this page. Please try again in a moment.</p>
        <button className="button" onClick={reset}>
          Try again
        </button>
      </div>
    </div>
  );
}
