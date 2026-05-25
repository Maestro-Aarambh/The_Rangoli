import { motion } from "framer-motion";
import CuratedAisles from "../sections/CuratedAisles";
import VisitGallery from "../sections/VisitGallery";
import Footer from "../sections/Footer";

const fadeInUp = {
  hidden: { opacity: 0, y: 40 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.4, ease: "easeOut" }, // was 0.8
  },
};

function Section({ children }) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.15 }}
      variants={fadeInUp}
      style={{ display: "block" }}
    >
      {children}
    </motion.div>
  );
}

export default function Home() {
  return (
    <div className="flex flex-col">

      {/* Hero */}
      <section className="relative h-screen w-full overflow-hidden">

        {/* Background Image */}
        <div
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage:
              "url('https://images.unsplash.com/photo-1600596542815-ffad4c1539a9?q=80&w=2075&auto=format&fit=crop')",
          }}
        />

        {/* Dark Overlay */}
        <div className="absolute inset-0 bg-black/35" />

        {/* Hero Content */}
        <motion.div
          className="absolute bottom-20 left-12 z-10 text-white"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        >
          <p className="text-[11px] uppercase tracking-[0.35em] mb-5 text-white/80">
            Established 2017
          </p>
          <h1
            className="text-[72px] leading-[0.95] font-normal max-w-2xl"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            The Art of<br />Modern Sanitation
          </h1>
          <button className="mt-8 bg-white text-black px-9 py-4 text-[11px] uppercase tracking-[0.28em] font-medium hover:bg-gray-100 transition">
            Explore Products
          </button>
        </motion.div>

        {/* Scroll Indicator */}
        <motion.div
          className="absolute bottom-7 left-12 z-10 flex items-center gap-4 text-white/75"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.3 }}
        >
          <div className="w-14 h-px bg-white/70" />
          <span className="text-[10px] uppercase tracking-[0.28em]">Scroll to Discover</span>
        </motion.div>

      </section>

      <Section><CuratedAisles /></Section>
      <Section><VisitGallery /></Section>
      <Section><Footer /></Section>

    </div>
  );
}