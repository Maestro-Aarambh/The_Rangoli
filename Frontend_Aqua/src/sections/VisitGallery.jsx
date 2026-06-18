function VisitGallery() {
  return (
    <section className="px-4 sm:px-6 lg:px-12 py-12 sm:py-16 lg:py-20 bg-surface">
      <div className="max-w-6xl mx-auto rounded-2xl overflow-hidden flex flex-col lg:flex-row border border-line shadow-sm">
        <div className="w-full lg:w-1/2 bg-canvas px-6 sm:px-10 lg:px-14 py-10 sm:py-14 lg:py-16 flex flex-col justify-center">
          <p className="text-[10px] uppercase tracking-[0.3em] text-brand mb-3">
            Lucknow Flagship Studio
          </p>

          <h2
            className="font-display text-2xl sm:text-3xl lg:text-[36px] font-normal text-ink mb-6 sm:mb-8"
          >
            Visit the Gallery
          </h2>

          <div className="mb-7">
            <p className="text-[10px] uppercase tracking-[0.2em] text-brand mb-2">
              Curation Address
            </p>
            <p className="text-[13px] text-muted leading-relaxed">
              102/25, Shivaji Marg, Hewett Road, Opp. Punjab National Bank,<br />
              Lucknow, Uttar Pradesh, India
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-6 sm:gap-12 mb-6 sm:mb-10">
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-brand mb-2">
                Operating Hours
              </p>
              <p className="text-[13px] text-muted leading-relaxed">
                Mon — Sat: 09:00 - 20:00
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-brand mb-2">
                Direct Hotline
              </p>
              <p className="text-[13px] text-muted leading-relaxed">
                +91 7905994709
              </p>
            </div>
          </div>
        </div>

        <div className="w-full lg:w-1/2 bg-line/40 flex items-center justify-center p-4 sm:p-6 lg:p-8 min-h-[280px] sm:min-h-[320px] lg:min-h-0">
          <div className="w-full h-full min-h-[240px] sm:min-h-[280px] lg:min-h-[360px] rounded-2xl overflow-hidden shadow-xl border-[4px] sm:border-[6px] border-ink/20">
            <iframe
              title="The Rangoli Lucknow"
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3559.8!2d80.9102364!3d26.8422406!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x399bfdb1f72e343f%3A0xc070b63cef453054!2sTHE%20RANGOLI!5e0!3m2!1sen!2sin!4v1779425857922"
              width="100%"
              height="100%"
              style={{ border: 0, minHeight: "240px" }}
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
