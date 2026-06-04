import { Link } from "react-router-dom";

function Footer() {
  return (
    <footer className="bg-white border-t border-gray-200">

      {/* Main Footer */}
      <div className="max-w-4xl mx-auto px-12 py-16 grid grid-cols-2 gap-12 text-center items-start">

        {/* Brand */}
        <div className="flex flex-col items-center">
          <h3 className="text-[18px] font-bold tracking-widest uppercase text-black mb-4">
            The Rangoli
          </h3>
          <p className="text-[13px] text-gray-500 leading-relaxed max-w-55">
            Defining the boundaries of luxury sanitation through architectural precision and timeless design since 2017.
          </p>
        </div>

        {/* Services */}
        <div className="flex flex-col items-center">
          <p className="text-[10px] uppercase tracking-[0.25em] text-amber-800 mb-5">
            Services
          </p>
          <ul className="flex flex-col gap-3 list-none p-0 m-0 w-fit">
            <li>
              <Link to="/consultation" className="text-[13px] text-gray-600 no-underline hover:text-black transition">
                Book a Custom Consultation
              </Link>
            </li>
            <li>
              <Link to="/maintenance" className="text-[13px] text-gray-600 no-underline hover:text-black transition">
                Maintenance
              </Link>
            </li>
            <li>
              <Link to="/installation" className="text-[13px] text-gray-600 no-underline hover:text-black transition">
                Home Installation
              </Link>
            </li>
          </ul>
        </div>

      </div>

      {/* Bottom Bar */}
      <div className="flex flex-col items-center pb-8">
        <div className="w-fit border-t border-gray-200 pt-5 flex items-center gap-8">
          <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.15em] text-gray-600">
            <svg xmlns="http://www.w3.org/2000/svg" width="13" height="13" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
              <circle cx="12" cy="12" r="10" />
              <path d="M15 9.354a6 6 0 1 0 0 5.292" />
            </svg>
            2025 The Rangoli. All Rights Reserved.
          </div>
          <Link to="/privacy" className="text-[11px] uppercase tracking-[0.15em] text-gray-600 no-underline hover:text-black transition">
            Privacy Policy
          </Link>
          <Link to="/terms" className="text-[11px] uppercase tracking-[0.15em] text-gray-600 no-underline hover:text-black transition">
            Terms of Service
          </Link>
        </div>
      </div>

    </footer>
  );
}

export default Footer;