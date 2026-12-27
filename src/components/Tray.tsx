import { useLayoutEffect, useRef, type HTMLAttributes } from 'react';

/**
 * Vertiefte Schiene für „eins von mehreren“. Unter dem Element mit der Klasse
 * „on“ oder „active“ liegt eine erhabene Taste, die beim Wechsel dorthin gleitet.
 */
export function Tray({ className = '', ...rest }: HTMLAttributes<HTMLDivElement>) {
  const ref = useRef<HTMLDivElement>(null);

  // Bewusst ohne Abhängigkeiten: Jede Auswahl kommt als neues Rendern an
  useLayoutEffect(() => {
    const el = ref.current!;
    const place = () => {
      const on = el.querySelector<HTMLElement>('.on, .active');
      el.style.setProperty('--key-o', on ? '1' : '0');
      if (!on) return;
      el.style.setProperty('--key-x', `${on.offsetLeft}px`);
      el.style.setProperty('--key-y', `${on.offsetTop}px`);
      el.style.setProperty('--key-w', `${on.offsetWidth}px`);
      el.style.setProperty('--key-h', `${on.offsetHeight}px`);
    };
    place();
    // Schrift geladen, Handy gedreht: Taste nachführen
    const observer = new ResizeObserver(place);
    observer.observe(el);
    for (const child of el.children) observer.observe(child);
    // erst nach dem ersten Bild animieren, damit die Taste nicht hereinfliegt
    const frame = requestAnimationFrame(() => (el.dataset.ready = ''));
    return () => {
      observer.disconnect();
      cancelAnimationFrame(frame);
    };
  });

  return <div ref={ref} className={`tray ${className}`} {...rest} />;
}
