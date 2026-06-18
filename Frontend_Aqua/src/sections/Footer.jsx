import { Link } from "react-router-dom";

function Footer({ withTopRule = false }) {
  return (
    <footer className={`bg-canvas${withTopRule ? " border-t border-line" : ""}`}>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-12 py-12 sm:py-16 grid grid-cols-1 sm:grid-cols-2 gap-10 sm:gap-12 text-center items-start">
        <div className="flex flex-col items-center">
          <h3 className="font-display text-[22px] font-medium tracking-[0.1em] uppercase text-ink mb-4">
            The Rangoli
          </h3>
          <p className="text-[13px] text-muted leading-relaxed max-w-xs sm:max-w-55">
            Defining the boundaries of luxury sanitation through architectural precision and timeless design since 2017.
          </p>
        </div>

        <div className="flex flex-col items-center">
          <p className="text-[10px] uppercase tracking-[0.25em] text-brand mb-5">
            Services
          </p>
          <ul className="flex flex-col gap-3 list-none p-0 m-0 w-fit">
            <li>
              <Link to="/consultation" className="text-[13px] text-muted no-underline hover:text-ink transition">
                Book a Custom Consultation
              </Link>
            </li>
            <li>
              <Link to="/maintenance" className="text-[13px] text-muted no-underline hover:text-ink transition">
                Maintenance
              </Link>
            </li>
            <li>
              <Link to="/installation" className="text-[13px] text-muted no-underline hover:text-ink transition">
                Home Installation
              </Link>
            </li>
          </ul>
        </div>
      </div>

      <div className="flex flex-col items-center pb-8 px-4">
        <div className="w-full max-w-fit border-t border-line pt-5 flex flex-col sm:flex-row items-center gap-4 sm:gap-8">
          <div className="flex items-center gap-1.5 text-[10px] sm:text-[11px] uppercase tracking-[0.15em] text-muted text-center">
            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
              <circle cx="12" cy="12" r="10" />
              <path d="M15 9.354a6 6 0 1 0 0 5.292" />
            </svg>
            2025 The Rangoli. All Rights Reserved.
          </div>
          <Link to="/privacy" className="text-[10px] sm:text-[11px] uppercase tracking-[0.15em] text-muted no-underline hover:text-ink transition">
            Privacy Policy
          </Link>
          <Link to="/terms" className="text-[10px] sm:text-[11px] uppercase tracking-[0.15em] text-muted no-underline hover:text-ink transition">
            Terms of Service
          </Link>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
