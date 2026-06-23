import { motion } from "framer-motion";
import { Sparkles, Droplets, Bath, ShowerHead } from "lucide-react";
import Footer from "@/sections/Footer";
import ChatConversation from "@/components/ChatConversation";
import useChatSession from "@/hooks/useChatSession";

const prompts = [
  "Wall mount basin tap for a small bathroom",
  "What are my options in smart WCs?",
  "Show me basin mixers in chrome",
  "Rimless wall hung WC under ₹20,000",
];

export default function Aqua() {
  const session = useChatSession({ active: true });

  const applyPrompt = (text) => {
    session.setInput(text);
    session.inputRef.current?.focus();
  };

  return (
    <div className="min-h-screen bg-surface flex flex-col">
      <section className="pt-20 sm:pt-24 pb-8 sm:pb-10 px-4 sm:px-6 lg:px-12 border-b border-line bg-canvas">
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="max-w-6xl mx-auto"
        >
          <p className="text-[10px] uppercase tracking-[0.35em] text-brand mb-3 flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5" aria-hidden />
            AI bathroom advisor
          </p>
          <h1 className="font-display text-3xl sm:text-4xl lg:text-[48px] font-normal text-ink leading-[1.05]">
            Meet Aqua
          </h1>
          <p className="text-body sm:text-[14px] text-muted mt-4 max-w-2xl leading-relaxed">
            Ask about basins, taps, showers, and toilets from The Rangoli catalogue. Aqua searches
            our range, compares options, and surfaces product cards you can open straight away.
          </p>
        </motion.div>
      </section>

      <section className="flex-1 px-4 sm:px-6 lg:px-12 py-8 sm:py-10 lg:py-12">
        <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.6fr)] gap-8 lg:gap-12 items-start">
          <aside className="lg:sticky lg:top-24 space-y-8">
            <div>
              <p className="text-[10px] uppercase tracking-[0.3em] text-brand mb-4">
                What Aqua can help with
              </p>
              <ul className="space-y-4 list-none p-0 m-0">
                <li className="flex gap-3 text-[13px] text-muted">
                  <Droplets className="w-4 h-4 shrink-0 text-brand mt-0.5" aria-hidden />
                  <span>Pick fixtures by room size, mounting type, finish, and budget</span>
                </li>
                <li className="flex gap-3 text-[13px] text-muted">
                  <Bath className="w-4 h-4 shrink-0 text-brand mt-0.5" aria-hidden />
                  <span>Coordinate basins, mixers, and WCs for a complete bathroom</span>
                </li>
                <li className="flex gap-3 text-[13px] text-muted">
                  <ShowerHead className="w-4 h-4 shrink-0 text-brand mt-0.5" aria-hidden />
                  <span>Explain plumbing terms and care advice in plain language</span>
                </li>
              </ul>
            </div>

            <div>
              <p className="text-[10px] uppercase tracking-[0.3em] text-brand mb-3">
                Try asking
              </p>
              <div className="flex flex-col gap-2">
                {prompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => applyPrompt(prompt)}
                    className="text-left text-[13px] px-4 py-3 border border-line bg-canvas text-muted hover:text-ink hover:border-brand/40 transition theme-panel"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>

            <p className="text-caption text-muted-light leading-relaxed">
              Prefer the showroom? Visit us Mon–Sat, 09:00–20:00 at Shivaji Marg, Lucknow — or call{" "}
              <a href="tel:+917905994709" className="text-muted hover:text-ink no-underline">
                +91 7905994709
              </a>
              .
            </p>
          </aside>

          <div
            className="flex flex-col h-[min(85vh,780px)] sm:h-[min(85vh,860px)] lg:h-[min(calc(100vh-9rem),920px)] max-h-[920px] min-h-[520px] overflow-hidden border border-line bg-canvas elevation-card theme-panel rounded-xl"
            aria-label="Aqua chat"
          >
            <ChatConversation variant="embedded" {...session} />
          </div>
        </div>
      </section>

      <Footer withTopRule />
    </div>
  );
}
