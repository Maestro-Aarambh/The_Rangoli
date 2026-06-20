function VisitGallery() {
  return (
    <section className="px-4 sm:px-6 lg:px-12 py-12 sm:py-16 lg:py-20 bg-surface">
      <div className="max-w-6xl mx-auto mobile-stack lg:flex lg:flex-row lg:rounded-2xl lg:overflow-hidden lg:border lg:border-line lg:shadow-sm">
        <div className="w-full lg:w-1/2 bg-canvas px-0 lg:px-14 py-6 lg:py-16 flex flex-col justify-center">
          <p className="text-caption text-brand mb-3">
            Lucknow Flagship Studio
          </p>

          <h2 className="font-display text-title sm:text-3xl lg:text-[36px] font-normal text-ink mb-6">
            Visit the Gallery
          </h2>

          <div className="mb-7 mobile-group">
            <p className="text-caption text-brand mb-2">Curation Address</p>
            <p className="mobile-body-sm text-muted leading-relaxed">
              102/25, Shivaji Marg, Hewett Road, Opp. Punjab National Bank,
              Lucknow, Uttar Pradesh, India
            </p>
          </div>

          <div className="mobile-stack lg:flex lg:flex-row lg:gap-12 mb-6 lg:mb-10">
            <div className="mobile-group">
              <p className="text-caption text-brand mb-2">Operating Hours</p>
              <p className="mobile-body-sm text-muted">Mon — Sat: 09:00 - 20:00</p>
            </div>
            <div className="mobile-group">
              <p className="text-caption text-brand mb-2">Direct Hotline</p>
              <p className="mobile-body-sm text-muted">+91 7905994709</p>
            </div>
          </div>
        </div>

        <div className="w-full lg:w-1/2 bg-line/40 flex items-center justify-center p-0 lg:p-8 min-h-[280px] lg:min-h-0">
          <div className="w-full h-full min-h-[280px] lg:min-h-[360px] lg:rounded-2xl overflow-hidden lg:shadow-xl lg:border-[6px] lg:border-ink/20">
            <iframe
              title="The Rangoli Lucknow"
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3559.8!2d80.9102364!3d26.8422406!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x399bfdb1f72e343f%3A0xc070b63cef453054!2sTHE%20RANGOLI!5e0!3m2!1sen!2sin!4v1779425857922"
              width="100%"
              height="100%"
              style={{ border: 0, minHeight: "280px" }}
              allowFullScreen=""
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export default VisitGallery;
