import { DndContext, DragOverlay, pointerWithin, useDraggable, useDroppable, type DragEndEvent, type DragStartEvent } from '@dnd-kit/core';
import { Fragment, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { del, get, post, put } from '../api';
import { Modal } from '../components/Modal';
import { Tray } from '../components/Tray';
import { Stepper } from '../components/PlanDialog';
import { useDndSensors } from '../components/SortableList';
import { addDays, dayMonth, fromIso, today, weekdayLong, weekdayShort, weekNumber, weekStart } from '../dates';
import { useLive, useStore } from '../store';
import { MEALS, RECIPE_TYPES, type Meal, type PlanEntry, type RecipeSummary } from '../types';
import { Icon, type IconName } from '../components/Icon';

type DragData = { kind: 'recipe'; recipe: RecipeSummary } | { kind: 'entry'; entry: PlanEntry };

export function PlannerPage() {
  const { recipes, me, toast, refresh, isParent } = useStore();
  const nav = useNavigate();
  const [start, setStart] = useState(weekStart(today()));
  const end = addDays(start, 6);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const [entries] = useLive<PlanEntry[]>('plan', () => get(`/plan?from=${start}&to=${end}`), [start]);
  const [q, setQ] = useState('');
  const [onlyLiked, setOnlyLiked] = useState(false);
  const [picker, setPicker] = useState<{ date: string; meal: Meal } | null>(null);
  const [editing, setEditing] = useState<PlanEntry | null>(null);
  const [dragging, setDragging] = useState<DragData | null>(null);
  const sensors = useDndSensors();

  const filtered = useMemo(() => {
    const n = q.trim().toLowerCase();
    return recipes
      .filter((r) => (!n || r.title.toLowerCase().includes(n)) && (!onlyLiked || r.like_user_ids.length > 0))
      .sort((a, b) => b.like_user_ids.length - a.like_user_ids.length || a.title.localeCompare(b.title));
  }, [recipes, q, onlyLiked]);

  const addEntry = async (date: string, meal: Meal, recipe: RecipeSummary | null, title?: string) => {
    await post('/plan', { date, meal, recipe_id: recipe?.id, title, servings: recipe?.servings });
    refresh('plan');
  };

  const onDragStart = (e: DragStartEvent) => setDragging(e.active.data.current as DragData);
  const onDragEnd = async (e: DragEndEvent) => {
    setDragging(null);
    if (!e.over) return;
    const [date, meal] = String(e.over.id).split('|') as [string, Meal];
    const data = e.active.data.current as DragData;
    if (data.kind === 'recipe') await addEntry(date, meal, data.recipe);
    else if (data.entry.date !== date || data.entry.meal !== meal) {
      await put(`/plan/${data.entry.id}`, { date, meal });
      refresh('plan');
    }
  };

  const copyPrev = async () => {
    const r = await post<{ copied: number }>('/plan/copy-week', { from: addDays(start, -7), to: start });
    refresh('plan');
    toast(r.copied ? `${r.copied} Einträge aus der Vorwoche übernommen` : 'Die Vorwoche ist leer');
  };

  return (
    <div className="page planner">
      <header className="page-head">
        <h1>Wochenplan</h1>
        {isParent && (
          <div className="row wrap">
            <button className="btn" onClick={copyPrev}><Icon name="copy" /> Vorwoche kopieren</button>
            <button className="btn primary" onClick={() => nav(`/einkauf?vonPlan=${start}`)}><Icon name="cart" /> Einkaufsliste erstellen</button>
          </div>
        )}
      </header>
      <div className="week-nav">
        <button className="btn" onClick={() => setStart(addDays(start, -7))} aria-label="Vorherige Woche"><Icon name="left" /></button>
        <button className="btn ghost week-label" onClick={() => setStart(weekStart(today()))} title="Zur aktuellen Woche">
          <strong>KW {weekNumber(start)}</strong> · {dayMonth(start)} – {dayMonth(end)}
        </button>
        <button className="btn" onClick={() => setStart(addDays(start, 7))} aria-label="Nächste Woche"><Icon name="right" /></button>
      </div>

      <DndContext sensors={sensors} collisionDetection={pointerWithin} onDragStart={onDragStart} onDragEnd={onDragEnd} onDragCancel={() => setDragging(null)}>
        <div className="planner-layout">
          <aside className="planner-recipes card">
            <h2>Rezepte</h2>
            <p className="muted small">Auf einen Tag ziehen oder im Kalender auf ＋ tippen.</p>
            <input className="input" type="search" placeholder="Suchen …" value={q} onChange={(e) => setQ(e.target.value)} />
            <button className={`chip${onlyLiked ? ' on' : ''}`} onClick={() => setOnlyLiked(!onlyLiked)}><Icon name="thumb" size={16} /> Beliebt in der Familie</button>
            <ul className="drag-list">
              {filtered.map((r) => <DraggableRecipe key={r.id} recipe={r} />)}
              {filtered.length === 0 && <li className="muted small">Keine Rezepte gefunden. <Link to="/rezepte">Zu den Rezepten</Link></li>}
            </ul>
          </aside>

          <div className="cal-scroll card">
            <div className="cal" role="grid" aria-label="Wochenkalender">
              <div className="cal-corner" />
              {days.map((d, i) => (
                <div key={d} role="columnheader" className={`cal-head${d === today() ? ' today' : ''}${i >= 5 ? ' weekend' : ''}`}>
                  <span className="cal-wd">{weekdayShort(d)}</span>
                  <span className="cal-date">{fromIso(d).getDate()}</span>
                </div>
              ))}
              {MEALS.map((m) => (
                <Fragment key={m.id}>
                  <div className="cal-meal" role="rowheader">
                    <Icon name={MEAL_ICON[m.id]} size={20} />
                    <span>{m.label}</span>
                  </div>
                  {days.map((d, i) => (
                    <MealCell key={d} id={`${d}|${m.id}`} label={`${weekdayLong(d)}, ${m.label}`}
                      className={`${d === today() ? ' today' : ''}${i >= 5 ? ' weekend' : ''}`}
                      onAdd={() => setPicker({ date: d, meal: m.id })}>
                      {(entries ?? [])
                        .filter((e) => e.date === d && e.meal === m.id)
                        .map((e) => <EntryChip key={e.id} entry={e} canMove={isParent} onOpen={() => setEditing(e)} />)}
                    </MealCell>
                  ))}
                </Fragment>
              ))}
            </div>
          </div>
        </div>
        <div className="cal-legend" aria-label="Legende">
          <span><i style={{ background: 'var(--accent)' }} />Normal</span>
          <span><i style={{ background: 'var(--sage)' }} />Thermomix</span>
          <span><i style={{ background: 'var(--terra)' }} />Airfryer</span>
          <span><i style={{ background: 'var(--ink-3)' }} />Freitext</span>
        </div>
        <DragOverlay>
          {dragging && (
            <div className="entry-chip overlay">
              {dragging.kind === 'recipe' ? dragging.recipe.title : dragging.entry.recipe_title ?? dragging.entry.title}
            </div>
          )}
        </DragOverlay>
      </DndContext>

      {picker && (
        <PickRecipe
          title={`${weekdayLong(picker.date)}, ${MEALS.find((m) => m.id === picker.meal)!.label}`}
          recipes={filtered}
          meId={me?.id}
          onClose={() => setPicker(null)}
          onPick={async (r, text) => {
            await addEntry(picker.date, picker.meal, r, text);
            setPicker(null);
          }}
        />
      )}
      {editing && <EditEntry entry={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

function DraggableRecipe({ recipe }: { recipe: RecipeSummary }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `r-${recipe.id}`, data: { kind: 'recipe', recipe } });
  const type = RECIPE_TYPES.find((t) => t.id === recipe.type)!;
  return (
    <li ref={setNodeRef} {...attributes} {...listeners} className={`drag-recipe${isDragging ? ' dragging' : ''}`}>
      <span aria-hidden>{type.icon}</span>
      <span className="grow">{recipe.title}</span>
      {recipe.like_user_ids.length > 0 && <span className="like-count"><Icon name="thumb" size={14} />{recipe.like_user_ids.length}</span>}
    </li>
  );
}

const MEAL_ICON: Record<Meal, IconName> = { breakfast: 'sunrise', lunch: 'sun', dinner: 'moon' };

function MealCell({ id, label, onAdd, children, className = '' }: { id: string; label: string; onAdd(): void; children: React.ReactNode; className?: string }) {
  const { setNodeRef, isOver } = useDroppable({ id });
  return (
    <div ref={setNodeRef} role="gridcell" className={`cal-cell${className}${isOver ? ' over' : ''}`}>
      {children}
      <button className="cal-add" onClick={onAdd} aria-label={`${label} hinzufügen`}><Icon name="plus" size={16} /></button>
    </div>
  );
}

function EntryChip({ entry, onOpen, canMove }: { entry: PlanEntry; onOpen(): void; canMove: boolean }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `e-${entry.id}`, data: { kind: 'entry', entry }, disabled: !canMove });
  return (
    <div ref={setNodeRef} {...attributes} {...listeners} className={`entry-chip type-${entry.recipe_type ?? 'free'}${isDragging ? ' dragging' : ''}${entry.recipe_id ? '' : ' free'}`}
      onClick={onOpen} role="button">
      {entry.recipe_id && (
        <span className="entry-thumb" style={entry.image_url ? { backgroundImage: `url("${entry.image_url}")` } : undefined} aria-hidden>
          {!entry.image_url && (RECIPE_TYPES.find((t) => t.id === entry.recipe_type)?.icon ?? '🍽️')}
        </span>
      )}
      <span className="grow">{entry.recipe_title ?? entry.title}</span>
      {entry.recipe_id && <small className="muted">{entry.servings} P.</small>}
    </div>
  );
}

function PickRecipe({ title, recipes, onClose, onPick, meId }: {
  title: string;
  recipes: RecipeSummary[];
  meId?: number;
  onClose(): void;
  onPick(r: RecipeSummary | null, text?: string): void;
}) {
  const [q, setQ] = useState('');
  const [free, setFree] = useState('');
  const n = q.trim().toLowerCase();
  const list = recipes.filter((r) => !n || r.title.toLowerCase().includes(n));
  return (
    <Modal title={title} onClose={onClose}>
      <input className="input" type="search" placeholder="Rezept suchen …" value={q} onChange={(e) => setQ(e.target.value)} autoFocus />
      <ul className="pick-list">
        {list.map((r) => (
          <li key={r.id}>
            <button className="pick-item" onClick={() => onPick(r)}>
              <span>{RECIPE_TYPES.find((t) => t.id === r.type)!.icon}</span>
              <span className="grow">{r.title}</span>
              {meId && r.like_user_ids.includes(meId) && <Icon name="thumb" size={14} />}
            </button>
          </li>
        ))}
      </ul>
      <form className="row" onSubmit={(e) => { e.preventDefault(); if (free.trim()) onPick(null, free.trim()); }}>
        <input className="input grow" placeholder="oder Freitext, z. B. „Essen bei Oma“" value={free} onChange={(e) => setFree(e.target.value)} />
        <button className="btn" disabled={!free.trim()}>Eintragen</button>
      </form>
    </Modal>
  );
}

function EditEntry({ entry, onClose }: { entry: PlanEntry; onClose(): void }) {
  const { refresh, isParent } = useStore();
  const nav = useNavigate();
  const [servings, setServings] = useState(entry.servings);
  const [meal, setMeal] = useState<Meal>(entry.meal);
  const [date, setDate] = useState(entry.date);
  const save = async () => {
    await put(`/plan/${entry.id}`, { servings, meal, date });
    refresh('plan');
    onClose();
  };
  if (!isParent) {
    return (
      <Modal title={entry.recipe_title ?? entry.title ?? 'Eintrag'} onClose={onClose}>
        {entry.recipe_id ? (
          <button className="btn block primary" onClick={() => nav(`/rezepte/${entry.recipe_id}`)}><Icon name="book" /> Rezept ansehen</button>
        ) : (
          <p>{entry.title}</p>
        )}
        <p className="muted small">Ändern oder entfernen können nur die Eltern.</p>
      </Modal>
    );
  }
  return (
    <Modal
      title={entry.recipe_title ?? entry.title ?? 'Eintrag'}
      onClose={onClose}
      footer={
        <>
          <button className="btn danger" onClick={async () => { await del(`/plan/${entry.id}`); refresh('plan'); onClose(); }}>Entfernen</button>
          <button className="btn primary" onClick={save}>Speichern</button>
        </>
      }
    >
      {entry.recipe_id && (
        <>
          <button className="btn block" onClick={() => nav(`/rezepte/${entry.recipe_id}`)}><Icon name="book" /> Rezept öffnen</button>
          <label className="field-label">Portionen</label>
          <Stepper value={servings} onChange={setServings} />
        </>
      )}
      <label className="field-label">Tag</label>
      <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      <label className="field-label">Mahlzeit</label>
      <Tray className="full">
        {MEALS.map((m) => (
          <button key={m.id} className={`tray-key${meal === m.id ? ' on' : ''}`} aria-pressed={meal === m.id} onClick={() => setMeal(m.id)}>{m.label}</button>
        ))}
      </Tray>
    </Modal>
  );
}
