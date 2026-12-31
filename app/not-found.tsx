import Link from 'next/link';

const LOGO_SRC = '/assets/aistudio/____Nepal___Orange_Logo___6_Editable_Layers_8f4534a7.png';

export default function NotFound() {
  return (
    <main className="lp-page lp-not-found">
      <div>
        <Link href="/" className="lp-wordmark" aria-label="ठीक Nepal home">
          <img src={LOGO_SRC} alt="ठीक Nepal logo" width={36} height={36} className="lp-logo-img" />
          <b>
            <span>ठीक</span> Nepal
          </b>
        </Link>
        <p className="caption-3 mono" style={{ color: '#FF4D00' }}>404</p>
        <h1 className="heading-1">This page is missing.</h1>
        <p className="body-3">Return to the homepage or continue your practice.</p>
        <Link href="/" className="lp-cta button-md">Back to homepage</Link>
      </div>
    </main>
  );
}
