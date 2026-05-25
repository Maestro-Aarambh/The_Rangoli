function VisitGallery() {
  return (
    <section className="px-12 py-20 bg-[#f3f2f8]">
      <div className="max-w-6xl mx-auto rounded-2xl overflow-hidden flex border border-gray-200">

        {/* Left — Info */}
        <div className="w-1/2 bg-white px-14 py-16 flex flex-col justify-center">

          <p className="text-[10px] uppercase tracking-[0.3em] text-amber-600 mb-3">
            Lucknow Flagship Studio
          </p>

          <h2
            className="text-[36px] font-normal text-black mb-8"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            Visit the Gallery
          </h2>

          {/* Address */}
          <div className="mb-7">
            <p className="text-[10px] uppercase tracking-[0.2em] text-amber-600 mb-2">
              Curation Address
            </p>
            <p className="text-[13px] text-gray-600 leading-relaxed">
              102/25, Shivaji Marg, Hewett Road, Opp. Punjab National Bank,<br />
              Lucknow, Uttar Pradesh, India
            </p>
          </div>

          {/* Hours & Hotline */}
          <div className="flex gap-12 mb-10">
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-amber-600 mb-2">
                Operating Hours
              </p>
              <p className="text-[13px] text-gray-600 leading-relaxed">
                Mon — Sat: 09:00 - 20:00
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase tracking-[0.2em] text-amber-600 mb-2">
                Direct Hotline
              </p>
              <p className="text-[13px] text-gray-600 leading-relaxed">
                +91 7905994709<br />
              </p>
            </div>
          </div>

        </div>

        {/* Right — Actual Google Map */}
        <div className="w-1/2 bg-[#c8c8cc] flex items-center justify-center p-8">
          <div className="w-full h-full rounded-2xl overflow-hidden shadow-xl border-[6px] border-gray-800 min-h-90">
            <iframe
              title="The Rangoli Lucknow"
              src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3559.8!2d80.9102364!3d26.8422406!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x399bfdb1f72e343f%3A0xc070b63cef453054!2sTHE%20RANGOLI!5e0!3m2!1sen!2sin!4v1779425857922"
              width="100%"
              height="100%"
              style={{ border: 0, minHeight: "360px" }}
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