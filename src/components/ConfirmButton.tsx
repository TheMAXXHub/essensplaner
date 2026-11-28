import { useState, type ReactNode } from 'react';

/** Zweistufiger Löschknopf ohne Browser-Dialog (die gehen in eingebetteten Ansichten oft nicht) */
export function ConfirmButton({ children, question, onConfirm, className = 'btn danger', label }: {
  children: ReactNode;
  question: string;
  onConfirm(): void | Promise<void>;
  className?: string;
  label?: string;
}) {
  const [ask, setAsk] = useState(false);
  if (!ask) {
    return (
      <button className={className} onClick={() => setAsk(true)} aria-label={label}>
        {children}
      </button>
    );
  }
  return (
    <span className="confirm-inline" role="group" aria-label={question}>
      <span className="small">{question}</span>
      <button className="btn small danger" onClick={async () => { setAsk(false); await onConfirm(); }}>Ja</button>
      <button className="btn small" onClick={() => setAsk(false)}>Nein</button>
    </span>
  );
}
