import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ArrowRight, MapPin, Phone, Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import Footer from "../sections/Footer";
import ResponsiveImage from "../components/ResponsiveImage";

const pillars = [
  {
    title: "Curated Collections",
    body:
      "Basins, faucets, showers, and sanitaryware from leading manufacturers — " +
      "selected for build quality, finish consistency, and long-term reliability in Indian homes.",
  },
  {
    title: "Showroom Guidance",
    body:
      "Whether you are a homeowner, plumber, or retailer, our team helps you compare " +
      "mounting types, finishes, and collections so you leave with a coordinated bathroom plan.",
  },
  {
    title: "After-Sales Support",
    body:
      "From custom consultations to maintenance and home installation, we stay involved " +
      "after the purchase so your fittings perform as intended for years.",
  },
];

const milestones = [
  { year: "2017", label: "The Rangoli opens in Lucknow as a premium sanitaryware studio." },
  { year: "Today", label: "A full catalogue of architectural basins, mixers, showers, and WC suites." },
];

export default function About() {
  return (
    <div className="min-h-screen bg-surface flex flex-col">
      {/* Hero */}
      <section className="pt-20 sm:pt-24 pb-10 sm:pb-14 px-4 sm:px-6 lg:px-12 border-b border-line bg-canvas">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="max-w-6xl mx-auto"
        >
          <p className="text-[10px] uppercase tracking-[0.35em] text-brand mb-3">
            Established 2017 · Lucknow
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[52px] font-normal text-ink leading-[1.05] max-w-3xl">
            About The Rangoli
          </h1>
          <p className="text-[13px] sm:text-[14px] text-muted mt-4 sm:mt-5 max-w-2xl leading-relaxed">
            We are a premium sanitaryware showroom dedicated to the art of modern sanitation —
            where hydraulic precision meets architectural restraint, and every fixture earns its place
            in the room.
          </p>
        </motion.div>
      </section>

      {/* Story + image */}
      <section className="px-4 sm:px-6 lg:px-12 py-12 sm:py-16 lg:py-20">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center">
          <div>
            <p className="text-[10px] uppercase tracking-[0.3em] text-brand mb-3">Our Story</p>
            <h2 className="font-display text-2xl sm:text-3xl text-ink font-normal mb-5">
              Defining luxury sanitation since 2017
            </h2>
            <p className="text-[13px] text-muted leading-relaxed mb-4">
              The Rangoli began with a simple belief: bathrooms deserve the same design discipline
              as the rest of a home. What started as a focused studio in Lucknow has grown into a
              destination for homeowners, architects, and trade professionals who want honest
              product knowledge — not a hard sell.
            </p>
            <p className="text-[13px] text-muted leading-relaxed">
              We stock wall-hung and counter-top basins, deck and wall-mount faucets, shower
              systems, and coordinated sanitaryware collections. Each aisle is curated so finishes,
              proportions, and mounting options work together when you are building or renovating
              a complete bathroom.
            </p>

            <ul className="mt-8 space-y-4 list-none p-0 m-0">
              {milestones.map((m) => (
                <li key={m.year} className="flex gap-4 items-start">
                  <span className="shrink-0 text-[11px] uppercase tracking-[0.2em] text-brand font-medium pt-0.5 min-w-[3.5rem]">
                    {m.year}
                  </span>
                  <span className="text-[13px] text-muted leading-relaxed">{m.label}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="relative aspect-[4/3] sm:aspect-[5/4] overflow-hidden border border-line shadow-sm">
            <ResponsiveImage
              src="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?q=80&w=1280&auto=format&fit=crop"
              alt="Modern bathroom interior with premium fixtures"
              preset="card"
              sizes="(max-width: 1024px) 100vw, 50vw"
              widths={[640, 960, 1280]}
              className="absolute inset-0 w-full h-full object-cover"
            />
          </div>
        </div>
      </section>

      {/* Pillars */}
      <section className="px-4 sm:px-6 lg:px-12 py-12 sm:py-16 bg-canvas border-y border-line">
        <div className="max-w-6xl mx-auto">
          <p className="text-[10px] uppercase tracking-[0.3em] text-brand mb-3 text-center">
            What We Offer
          </p>
          <h2 className="font-display text-2xl sm:text-3xl text-ink font-normal text-center mb-10 sm:mb-12">
            More than a product catalogue
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 sm:gap-8">
            {pillars.map((item) => (
              <div
                key={item.title}
                className="border border-line bg-surface px-6 py-8 sm:px-8 sm:py-10"
              >
                <h3 className="font-display text-xl text-ink mb-3">{item.title}</h3>
                <p className="text-[13px] text-muted leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Visit + CTA */}
      <section className="px-4 sm:px-6 lg:px-12 py-12 sm:py-16 lg:py-20">
        <div className="max-w-6xl mx-auto rounded-2xl overflow-hidden border border-line shadow-sm flex flex-col lg:flex-row bg-canvas">
          <div className="w-full lg:w-1/2 px-6 sm:px-10 lg:px-12 py-10 sm:py-12 flex flex-col justify-center">
            <p className="text-[10px] uppercase tracking-[0.3em] text-brand mb-3">
              Visit the Gallery
            </p>
            <h2 className="font-display text-2xl sm:text-3xl text-ink font-normal mb-6">
              Experience finishes in person
            </h2>
            <p className="text-[13px] text-muted leading-relaxed mb-8">
              Photos and spec sheets only go so far. Touch the ceramics, compare chrome against
              matte black, and walk out with a shortlist you are confident about.
            </p>

            <ul className="space-y-4 list-none p-0 m-0 mb-8">
              <li className="flex gap-3 text-[13px] text-muted">
                <MapPin className="w-4 h-4 shrink-0 text-brand mt-0.5" aria-hidden />
                <span>
                  102/25, Shivaji Marg, Hewett Road, Opp. Punjab National Bank,
                  <br />
                  Lucknow, Uttar Pradesh, India
                </span>
              </li>
              <li className="flex gap-3 text-[13px] text-muted">
                <Clock className="w-4 h-4 shrink-0 text-brand mt-0.5" aria-hidden />
                <span>Mon — Sat: 09:00 – 20:00</span>
              </li>
              <li className="flex gap-3 text-[13px] text-muted">
                <Phone className="w-4 h-4 shrink-0 text-brand mt-0.5" aria-hidden />
                <a href="tel:+917905994709" className="text-muted hover:text-ink transition no-underline">
                  +91 7905994709
                </a>
              </li>
            </ul>

            <div className="flex flex-wrap gap-3">
              <Button
                asChild
                variant="secondary"
                className="rounded-none text-[11px] uppercase tracking-[0.2em] px-6"
              >
                <Link to="/faucets">
                  Browse catalogue
                  <ArrowRight className="w-3.5 h-3.5 ml-2" />
                </Link>
              </Button>
              <Button
                asChild
                variant="outline"
                className="rounded-none text-[11px] uppercase tracking-[0.2em] px-6 border-line"
              >
                <Link to="/">Back to home</Link>
              </Button>
            </div>
          </div>

          <div className="w-full lg:w-1/2 bg-line/30 p-4 sm:p-6 lg:p-8 min-h-[260px]">
            <div className="w-full h-full min-h-[220px] lg:min-h-[320px] rounded-xl overflow-hidden border border-ink/10">
              <iframe
                title="The Rangoli showroom location"
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3559.8!2d80.9102364!3d26.8422406!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x399bfdb1f72e343f%3A0xc070b63cef453054!2sTHE%20RANGOLI!5e0!3m2!1sen!2sin!4v1779425857922"
                width="100%"
                height="100%"
                style={{ border: 0, minHeight: "220px" }}
                allowFullScreen=""
                loading="lazy"
                referrerPolicy="no-referrer-when-downgrade"
              />
            </div>
          </div>
        </div>
      </section>

      <Footer withTopRule />
    </div>
  );
}
