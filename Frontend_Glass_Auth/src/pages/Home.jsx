/**
 * src/pages/Home.jsx  — Landing page
 *
 * Composed from three full-width sections + a footer:
 *   1. Hero          — full-screen background image with headline + CTA
 *   2. CuratedAisles — 3-column category card grid
 *   3. VisitGallery  — store info + embedded Google Map
 *   4. Footer
 *
 * Animation:
 *   Each section below the hero is wrapped in a <Section> helper that
 *   uses framer-motion's whileInView to trigger a fade-up animation
 *   as the user scrolls. `once: true` means it only plays once.
 *
 * Fix (back-navigation blank Home page):
 *   The previous <Section> wrapper used:
 *     initial="hidden"  whileInView="visible"  viewport={{ once: true }}
 *
 *   `once: true` means framer-motion fires the animation exactly once per
 *   component *instance*. When the user navigates away (to /faucets) and
 *   returns via browser back, React *remounts* Home from scratch — new
 *   instance, fresh animation state. However, because the browser restores
 *   the scroll position to mid-page (where the sections already were), the
 *   sections are *already in the viewport* before framer-motion's
 *   IntersectionObserver has a chance to fire. The observer fires once,
 *   sees the element is visible, records "done" — but the animation still
 *   starts from `initial="hidden"` (opacity:0, y:40) and never gets the
 *   trigger to transition to "visible" because the once-flag is consumed
 *   before the element animates.
 *
 *   Fix: change `once: true` → `once: false` in the Section viewport config.
 *   This lets the observer re-trigger on every mount/scroll, so sections
 *   that are already in view on remount still animate to visible correctly.
 *   The visible-only-once aesthetic is preserved because the user scrolls
 *   down linearly on a fresh visit — sections enter the viewport one by one.
 *
 * Hero button:
 *   Uses shadcn <Button> with className overrides to match the hero's
 *   white-fill / uppercase / tight-tracking aesthetic while inheriting
 *   the consistent focus-ring and disabled behaviour from the variant system.
 *
 * Debug:
 *   No data fetching on this page — all content is static or
 *   loaded by child section components.
 */

import { motion }       from "framer-motion";
import { Link }           from "react-router-dom";
import { Button }       from "@/components/ui/button";
import CuratedAisles    from "../sections/CuratedAisles";
import VisitGallery     from "../sections/VisitGallery";
import Footer           from "../sections/Footer";
import ResponsiveImage  from "../components/ResponsiveImage";

/** Fade-up animation variant shared across all scroll-triggered sections */
const fadeInUp = {
  hidden:  { opacity: 0, y: 40 },
  visible: {
    opacity: 1, y: 0,
    transition: { duration: 0.4, ease: "easeOut" },
  },
};

/**
 * Section — thin wrapper that adds a scroll-triggered fade-up animation
 * to any child component. Used for CuratedAisles, VisitGallery, Footer.
 *
 * viewport.once = false → re-triggers on every mount so sections already
 *   in view after browser back still animate to visible. (Previously `true`
 *   caused blank content on back-navigation — see fix note in file header.)
 * viewport.amount = 0.15 → triggers when 15% of the section enters viewport
 */
function Section({ children, animateOnce = false }) {
  return (
    <motion.div
      initial="hidden"
      whileInView="visible"
      viewport={{ once: animateOnce, amount: 0.15 }}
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

      {/* ── Hero — full-screen background image ──────────────────────────── */}
      <section className="relative min-h-[100dvh] lg:h-screen w-full overflow-hidden theme-hero-shell bg-ink">

        <ResponsiveImage
          src="/images/hero-showroom.png"
          alt="The Rangoli sanitaryware showroom in Lucknow"
          preset="hero"
          priority
          sizes="100vw"
          className="absolute inset-0 w-full h-full object-cover object-top lg:object-center"
        />

        {/* Desktop: diagonal overlay. Mobile: bottom scrim only so full photo stays visible */}
        <div className="absolute inset-0 hero-gradient-overlay pointer-events-none hidden lg:block" />
        <div className="absolute inset-x-0 bottom-0 h-[58%] lg:h-2/5 hero-gradient-bottom hero-gradient-bottom--mobile pointer-events-none" />

        <motion.div
          className="absolute bottom-16 sm:bottom-20 left-4 sm:left-8 lg:left-12 z-10 max-w-[90vw] sm:max-w-2xl"
          initial={{ opacity: 0, y: 30 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: "easeOut" }}
        >
          <p className="text-caption mb-5 text-white/80">
            Established 2017 · Lucknow
          </p>
          <h1 className="font-display text-display text-4xl sm:text-5xl md:text-6xl lg:text-[72px] font-normal text-white flow-lead-wide">
            Spaces you&apos;re proud to show, not just use
          </h1>
          <p className="text-body text-white/80 mt-4 flow-lead max-w-md">
            From first sketch to final install, we help you pick fixtures that look stunning and perform for years.
          </p>
          <span className="flow-eyeline flow-eyeline--light" aria-hidden="true" />

          <Button
            asChild
            variant="secondary"
            size="lg"
            className="mt-8 bg-canvas text-ink hover:text-ink px-9 text-caption font-medium rounded-none hover:bg-surface border border-line/60 min-w-[11rem] shadow-sm"
          >
            <Link to="/faucets">Find your finish</Link>
          </Button>
        </motion.div>

        {/* Scroll indicator — fades in after hero text */}
        <motion.div
          className="absolute bottom-5 sm:bottom-7 left-4 sm:left-8 lg:left-12 z-10 flex items-center gap-4 text-white/75"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.6, delay: 0.3 }}
        >
          <div className="w-14 h-px bg-white/70" />
          <span className="text-[10px] uppercase tracking-[0.28em]">Scroll to Discover</span>
        </motion.div>
      </section>

      {/* ── Scroll sections — each wrapped in fade-up animation ──────────── */}
      <Section animateOnce>
        <div className="cv-auto">
          <CuratedAisles />
        </div>
      </Section>
      <Section>
        <div className="cv-auto">
          <VisitGallery />
        </div>
      </Section>
      <Section>
        <div className="cv-auto">
          <Footer />
        </div>
      </Section>
    </div>
  );
}