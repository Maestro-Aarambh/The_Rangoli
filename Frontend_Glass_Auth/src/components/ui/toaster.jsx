/**
 * src/components/ui/toaster.jsx  — Toaster
 *
 * The global toast renderer. Mount this once near the root of your app
 * (inside App.jsx, after BrowserRouter) so it's always present.
 *
 * It reads from useToast() and renders active toasts inside
 * ToastProvider + ToastViewport (bottom-right of the screen).
 *
 * Usage (in App.jsx):
 *   import { Toaster } from "@/components/ui/toaster";
 *   ...
 *   <BrowserRouter>
 *     <Navbar />
 *     <Routes>...</Routes>
 *     <Toaster />       ← add here
 *   </BrowserRouter>
 */

import {
  Toast,
  ToastClose,
  ToastDescription,
  ToastProvider,
  ToastTitle,
  ToastViewport,
} from "@/components/ui/toast";
import { useToast } from "@/components/ui/use-toast";

export function Toaster() {
  // toasts — live array of active toast objects from module-level state
  const { toasts } = useToast();

  return (
    <ToastProvider>
      {toasts.map(({ id, title, description, action, ...props }) => (
        <Toast key={id} {...props}>
          {/* Text block — title and optional description */}
          <div className="grid gap-1">
            {title       && <ToastTitle>{title}</ToastTitle>}
            {description && <ToastDescription>{description}</ToastDescription>}
          </div>

          {/* Optional action button (e.g. "View Cart", "Undo") */}
          {action}

          {/* X close button — always present */}
          <ToastClose />
        </Toast>
      ))}

      {/* Fixed bottom-right portal where all toasts render */}
      <ToastViewport />
    </ToastProvider>
  );
}
