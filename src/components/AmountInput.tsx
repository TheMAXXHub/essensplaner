import { useEffect, useState } from 'react';

const show = (n: number | null) => (n == null ? '' : String(Math.round(n * 100) / 100).replace('.', ','));

/** Zahlenfeld mit deutschem Komma, das Zwischenstände wie „1,“ beim Tippen zulässt */
export function AmountInput({ value, onChange, className = 'input amt', placeholder = 'Menge' }: {
  value: number | null;
  onChange(n: number | null): void;
  className?: string;
  placeholder?: string;
}) {
  const [text, setText] = useState(show(value));
  useEffect(() => {
    const parsed = text.trim() === '' ? null : Number(text.replace(',', '.'));
    if (parsed !== value) setText(show(value));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  return (
    <input
      className={className}
      inputMode="decimal"
      placeholder={placeholder}
      aria-label={placeholder}
      value={text}
      onChange={(e) => {
        const t = e.target.value;
        setText(t);
        if (t.trim() === '') return onChange(null);
        const n = Number(t.replace(',', '.'));
        if (Number.isFinite(n)) onChange(n);
      }}
    />
  );
}
