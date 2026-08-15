export default function NumericCell({ children, className = "" }) {
  return (
    <span className={`block text-right tabular-nums text-sm text-slate-800 ${className}`}>
      {children}
    </span>
  );
}
