import { useState } from 'react';
import { post } from '../api';
import { addDays, dayMonth, today, weekdayShort, weekStart } from '../dates';
import { useStore } from '../store';
import { MEALS, type Meal } from '../types';
import { Modal } from './Modal';
import { Tray } from './Tray';

/** Rezept per Tagesauswahl einplanen (Alternative zu Drag and Drop, ideal am Handy) */
export function PlanDialog({ recipeId, title, servings, onClose }: { recipeId: number; title: string; servings: number; onClose(): void }) {
  const { toast, refresh } = useStore();
  const [start, setStart] = useState(weekStart(today()));
  const [days, setDays] = useState<string[]>([]);
  const [meal, setMeal] = useState<Meal>('dinner');
  const [portions, setPortions] = useState(servings);
  const week = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const toggle = (d: string) => setDays((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d]));

  const save = async () => {
    for (const d of days) await post('/plan', { date: d, meal, recipe_id: recipeId, servings: portions });
    refresh('plan');
    toast(`„${title}“ an ${days.length} Tag${days.length > 1 ? 'en' : ''} eingeplant`);
    onClose();
  };

  return (
    <Modal
      title="Einplanen"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Abbrechen</button>
          <button className="btn primary" disabled={!days.length} onClick={save}>Einplanen</button>
        </>
      }
    >
      <p className="muted">{title}</p>
      <div className="row between">
        <button className="btn" onClick={() => setStart(addDays(start, -7))} aria-label="Vorherige Woche">‹</button>
        <strong>Woche ab {dayMonth(start)}</strong>
        <button className="btn" onClick={() => setStart(addDays(start, 7))} aria-label="Nächste Woche">›</button>
      </div>
      <div className="day-picker">
        {week.map((d) => (
          <button key={d} className={`chip big${days.includes(d) ? ' on' : ''}`} onClick={() => toggle(d)} aria-pressed={days.includes(d)}>
            <b>{weekdayShort(d)}</b>
            <small>{dayMonth(d)}</small>
          </button>
        ))}
      </div>
      <label className="field-label">Mahlzeit</label>
      <Tray className="full">
        {MEALS.map((m) => (
          <button key={m.id} className={`tray-key${meal === m.id ? ' on' : ''}`} aria-pressed={meal === m.id} onClick={() => setMeal(m.id)}>
            {m.label}
          </button>
        ))}
      </Tray>
      <label className="field-label">Portionen</label>
      <Stepper value={portions} onChange={setPortions} />
    </Modal>
  );
}

export function Stepper({ value, onChange, min = 1 }: { value: number; onChange(n: number): void; min?: number }) {
  return (
    <div className="stepper">
      <button className="btn" onClick={() => onChange(Math.max(min, value - 1))} aria-label="Weniger">−</button>
      <span>{value}</span>
      <button className="btn" onClick={() => onChange(value + 1)} aria-label="Mehr">+</button>
    </div>
  );
}
