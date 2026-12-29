const DIGITS = "₀₁₂₃₄₅₆₇₈₉";

/** Sets subscript characters as real subscripts, which stay readable at small sizes. */
export function Formula({ children }: { children: string }) {
  return (
    <span className="formula">
      {children.split(/([₀-₉]+)/).map((part, index) => index % 2
        ? <sub key={index}>{Array.from(part, (digit) => DIGITS.indexOf(digit)).join("")}</sub>
        : part)}
    </span>
  );
}
