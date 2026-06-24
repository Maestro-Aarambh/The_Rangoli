import MobileSheet from "@/components/mobile/MobileSheet";

/**
 * Slide-in panel for mobile nav / filters. Hidden at lg+ via caller.
 */
export default function MobileDrawer({ open, onClose, title, children, side = "right", variant = "menu" }) {
  const panelWidth = variant === "filters" ? "w-[min(68vw,15rem)]" : "w-[min(94vw,22rem)]";

  return (
    <MobileSheet
      open={open}
      onClose={onClose}
      title={title}
      side={side}
      showHandle={false}
      recedePage={false}
      panelClassName={panelWidth}
    >
      <div className="flex-1 overflow-y-auto overflow-x-hidden px-4 py-5">{children}</div>
    </MobileSheet>
  );
}
