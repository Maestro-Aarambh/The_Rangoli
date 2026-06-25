/** Color dots previewing a theme palette in the switcher */
export default function ThemeSwatch({ colors }) {
  return (
    <span className="flex gap-0.5 shrink-0" aria-hidden="true">
      {colors.map((c) => (
        <span
          key={c}
          className="w-2.5 h-2.5 rounded-full border border-line/60"
          style={{ backgroundColor: c }}
        />
      ))}
    </span>
  );
}
