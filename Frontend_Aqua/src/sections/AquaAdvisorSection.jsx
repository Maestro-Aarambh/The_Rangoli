import { MessageSquare } from "lucide-react";

const SAMPLE_PRODUCTS = [
  { name: "Wall-mount basin mixer", price: "₹4,850" },
  { name: "Rain shower head 200mm", price: "₹12,400" },
];

function AquaAdvisorSection() {
  return (
    <section className="px-4 sm:px-6 lg:px-12 py-14 sm:py-20 bg-canvas border-y border-line">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 lg:gap-16 items-center max-w-6xl mx-auto">
        <div>
          <p className="text-caption text-brand mb-3">Aqua advisor</p>
          <h2 className="font-display text-title sm:text-3xl text-ink mb-4">
            Ask, compare, and shortlist — inside the catalogue
          </h2>
          <p className="text-body text-muted max-w-md leading-relaxed">
            Aqua reads our live product data to suggest basins, taps, and showers that
            match your space, finish, and budget — then links straight to the detail page.
          </p>
          <p className="text-[11px] text-muted-light mt-4">
            Use the chat icon on any page to open the advisor.
          </p>
        </div>

        <div className="relative mx-auto w-full max-w-sm lg:max-w-md lg:ml-auto">
          <div
            className="aqua-preview-skew border border-line bg-surface elevation-card"
            aria-hidden="true"
          >
            <div className="flex items-center gap-2 px-4 py-3 border-b border-line bg-canvas">
              <MessageSquare className="w-4 h-4 text-brand" strokeWidth={1.8} />
              <div>
                <p className="font-display text-base leading-tight text-ink">Aqua</p>
                <p className="text-[10px] text-muted">Bathroom advisor</p>
              </div>
            </div>

            <div className="px-4 py-4 space-y-3">
              <div className="flex justify-end">
                <div className="max-w-[85%] px-3 py-2 text-xs bg-ink text-white leading-relaxed">
                  Wall mount tap for a compact guest bath, chrome finish
                </div>
              </div>

              <div className="flex justify-start">
                <div className="max-w-[90%] px-3 py-2 text-xs bg-canvas border border-line text-ink leading-relaxed">
                  Here are two wall-mount options that fit smaller basins and stay within
                  a mid-range budget.
                </div>
              </div>

              <div className="space-y-2 pl-1">
                {SAMPLE_PRODUCTS.map((p) => (
                  <div
                    key={p.name}
                    className="flex items-center justify-between gap-3 border border-line bg-canvas px-3 py-2"
                  >
                    <span className="text-[11px] text-ink line-clamp-1 min-w-0">{p.name}</span>
                    <span className="text-price text-[11px] shrink-0">{p.price}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default AquaAdvisorSection;
