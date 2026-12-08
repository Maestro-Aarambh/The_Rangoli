function Footer({ withTopRule = false }) {
  return (
    <footer className={`bg-canvas${withTopRule ? " border-t border-line" : ""}`}>
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-12 py-12 sm:py-16 grid grid-cols-1 sm:grid-cols-2 gap-10 sm:gap-12 text-center items-start">
        <div className="flex flex-col items-center">
          <h3 className="font-display text-[22px] font-medium tracking-[0.1em] uppercase text-ink mb-4">
            The Rangoli
          </h3>
          <p className="text-body text-muted leading-relaxed max-w-xs sm:max-w-55 flow-lead mx-auto">
            Turn bathroom decisions into rooms you&apos;re proud to live with — guided from selection through install.
          </p>
        </div>

        <div className="flex flex-col items-center">
          <p className="text-caption text-brand mb-5">Services</p>
          <ul className="flex flex-col gap-3 list-none p-0 m-0 w-fit">
            <li className="text-body text-muted">Custom consultation</li>
            <li className="text-body text-muted">Maintenance</li>
            <li className="text-body text-muted">Home installation</li>
          </ul>
        </div>
      </div>

      <div className="flex justify-center pb-8 px-4 sm:px-6 lg:px-12">
        <div className="w-full max-w-4xl border border-line px-4 sm:px-6 py-3.5 sm:py-4 flex flex-wrap items-center justify-center gap-x-6 sm:gap-x-8 gap-y-2 text-center">
          <span className="inline-flex items-center justify-center gap-1.5 text-[10px] sm:text-[11px] uppercase tracking-[0.15em] text-muted leading-none">
            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8" className="shrink-0">
              <circle cx="12" cy="12" r="10" />
              <path d="M15 9.354a6 6 0 1 0 0 5.292" />
            </svg>
            2025 The Rangoli. All Rights Reserved.
          </span>
          <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.15em] text-muted leading-none">
            Privacy Policy
          </span>
          <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.15em] text-muted leading-none">
            Terms of Service
          </span>
        </div>
      </div>
    </footer>
  );
}

export default Footer;
