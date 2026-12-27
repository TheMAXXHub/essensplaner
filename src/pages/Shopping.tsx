import { closestCorners, DndContext, useDroppable, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { del, get, post, put } from '../api';
import { AmountInput } from '../components/AmountInput';
import { Modal } from '../components/Modal';
import { Tray } from '../components/Tray';
import { useDndSensors } from '../components/SortableList';
import { addDays, dayMonth, today, weekStart } from '../dates';
import { formatAmount, parseIngredientLine } from '../../server/lib/units';
import { useLive, useStore } from '../store';
import type { Category, PlanIngredient, ShoppingItem, ShoppingList } from '../types';
import { Icon } from '../components/Icon';

const LIST_KEY = 'essensplaner.list';
const qty = (amount: number | null, unit: string) => [formatAmount(amount), unit].filter(Boolean).join(' ');

export function ShoppingPage() {
  const { refresh, toast } = useStore();
  const [params, setParams] = useSearchParams();
  const [lists] = useLive<ShoppingList[]>('shopping', () => get('/shopping/lists'));
  const [cats] = useLive<Category[]>('shopping', () => get('/shopping/categories'));
  const [listId, setListId] = useState<number | null>(() => {
    try {
      return Number(localStorage.getItem(LIST_KEY)) || null;
    } catch {
      return null;
    }
  });
  const activeList = lists?.find((l) => l.id === listId) ?? lists?.[0];
  const [items] = useLive<ShoppingItem[]>('shopping', () => (activeList ? get(`/shopping/items?list=${activeList.id}`) : Promise.resolve([])), [activeList?.id]);
  const [text, setText] = useState('');
  const [newList, setNewList] = useState<string | null>(null);
  const [edit, setEdit] = useState<ShoppingItem | null>(null);
  const fromPlan = params.get('vonPlan');
  const [planOpen, setPlanOpen] = useState(!!fromPlan);

  const selectList = (id: number) => {
    setListId(id);
    try {
      localStorage.setItem(LIST_KEY, String(id));
    } catch {}
  };

  const add = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !activeList) return;
    const p = parseIngredientLine(text);
    await post('/shopping/items', { list_id: activeList.id, name: p.name || text.trim(), amount: p.amount, unit: p.unit });
    setText('');
    refresh('shopping');
  };

  const toggle = async (it: ShoppingItem) => {
    await put(`/shopping/items/${it.id}`, { checked: !it.checked });
    refresh('shopping');
  };
  const remove = async (it: ShoppingItem) => {
    await del(`/shopping/items/${it.id}`);
    refresh('shopping');
  };

  const open = (items ?? []).filter((i) => !i.checked);
  const done = (items ?? []).filter((i) => i.checked);

  return (
    <div className="page shopping">
      <header className="page-head">
        <h1>Einkauf</h1>
        <button className="btn primary" onClick={() => setPlanOpen(true)}><Icon name="calendar" /> Aus Wochenplan</button>
      </header>

      <Tray className="tabs" role="tablist">
        {(lists ?? []).map((l) => (
          <button key={l.id} role="tab" aria-selected={activeList?.id === l.id} className={`tray-key${activeList?.id === l.id ? ' on' : ''}`} onClick={() => selectList(l.id)}>
            {l.name} {l.open_count > 0 && <span className="count">{l.open_count}</span>}
          </button>
        ))}
        {newList === null ? (
          <button className="tray-key add" onClick={() => setNewList('')}><Icon name="plus" /> Liste</button>
        ) : (
          <form className="row" onSubmit={async (e) => {
            e.preventDefault();
            if (!newList.trim()) return setNewList(null);
            const l = await post<ShoppingList>('/shopping/lists', { name: newList.trim() });
            setNewList(null);
            selectList(l.id);
            refresh('shopping');
          }}>
            <input id="new-list" className="input" autoFocus placeholder="z. B. Drogerie" value={newList} onChange={(e) => setNewList(e.target.value)} onBlur={() => !newList.trim() && setNewList(null)} />
            <button className="btn primary">OK</button>
          </form>
        )}
      </Tray>

      {activeList && (
        <>
          <form className="add-bar" onSubmit={add}>
            <input className="input grow" placeholder="Artikel hinzufügen, z. B. „500 g Hackfleisch“" value={text} onChange={(e) => setText(e.target.value)} />
            <button className="btn primary" disabled={!text.trim()} aria-label="Hinzufügen"><Icon name="plus" /></button>
          </form>

          {items && items.length > 0 && (
            <div className="progress">
              <div className="progress-track" role="progressbar" aria-label="Erledigte Artikel" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={done.length}>
                {done.length > 0 && <i style={{ width: `${(done.length / items.length) * 100}%` }} />}
              </div>
              <span>{done.length} von {items.length} erledigt</span>
            </div>
          )}

          {open.length === 0 && done.length === 0 && <div className="empty"><p>Die Liste ist leer.</p></div>}

          <ItemBoard items={open} cats={cats ?? []} onToggle={toggle} onEdit={setEdit} onRemove={remove} />

          {done.length > 0 && (
            <section className="card done-section">
              <div className="row between">
                <h2>Erledigt ({done.length})</h2>
                <button className="btn" onClick={async () => {
                  await post(`/shopping/lists/${activeList.id}/clear-checked`);
                  refresh('shopping');
                  toast('Erledigte Artikel entfernt');
                }}><Icon name="broom" /> Entfernen</button>
              </div>
              <ul className="items">
                {done.map((it) => (
                  <li key={it.id} className="item checked">
                    <button className="check on" onClick={() => toggle(it)} aria-label="Wieder offen"><Icon name="check" stroke={3} size={16} /></button>
                    <span className="item-text" onClick={() => setEdit(it)}>{qty(it.amount, it.unit)} {it.name}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}

      {edit && <EditItem item={edit} cats={cats ?? []} lists={lists ?? []} onClose={() => setEdit(null)} />}
      {planOpen && (
        <FromPlanDialog
          start={fromPlan ?? weekStart(today())}
          lists={lists ?? []}
          cats={cats ?? []}
          defaultList={activeList?.id}
          onClose={() => {
            setPlanOpen(false);
            if (fromPlan) setParams({}, { replace: true });
          }}
          onDone={(id) => selectList(id)}
        />
      )}
    </div>
  );
}

/** Offene Artikel nach Kategorien, per Drag and Drop sortier- und verschiebbar */
function ItemBoard({ items, cats, onToggle, onEdit, onRemove }: {
  items: ShoppingItem[];
  cats: Category[];
  onToggle(i: ShoppingItem): void;
  onEdit(i: ShoppingItem): void;
  onRemove(i: ShoppingItem): void;
}) {
  const { refresh } = useStore();
  const sensors = useDndSensors();
  const [local, setLocal] = useState(items);
  useEffect(() => setLocal(items), [items]);

  const groups = useMemo(() => {
    const known = new Set(cats.map((c) => c.id));
    const g = cats.map((c) => ({ cat: c, items: local.filter((i) => i.category_id === c.id).sort((a, b) => a.sort - b.sort) }));
    const orphan = local.filter((i) => i.category_id == null || !known.has(i.category_id));
    if (orphan.length) g.push({ cat: { id: 0, name: 'Ohne Kategorie', sort: 999 }, items: orphan });
    return g;
  }, [local, cats]);

  const onEnd = async (e: DragEndEvent) => {
    if (!e.over) return;
    const activeId = Number(String(e.active.id).slice(2));
    const overId = String(e.over.id);
    const active = local.find((i) => i.id === activeId);
    if (!active) return;
    let targetCat: number;
    let overItemId: number | null = null;
    if (overId.startsWith('c-')) targetCat = Number(overId.slice(2));
    else {
      overItemId = Number(overId.slice(2));
      targetCat = local.find((i) => i.id === overItemId)?.category_id ?? 0;
    }
    const target = groups.find((g) => g.cat.id === targetCat);
    if (!target) return;
    const ids = target.items.map((i) => i.id).filter((id) => id !== activeId);
    const idx = overItemId != null ? ids.indexOf(overItemId) : -1;
    if (overItemId != null && overItemId !== activeId && idx >= 0) {
      const oldIdx = target.items.findIndex((i) => i.id === activeId);
      const overIdx = target.items.findIndex((i) => i.id === overItemId);
      ids.splice(oldIdx >= 0 && oldIdx < overIdx ? idx + 1 : idx, 0, activeId);
    } else ids.push(activeId);
    const catValue = targetCat || null;
    // sofort lokal anzeigen, dann speichern
    setLocal((l) => l.map((i) => (i.id === activeId ? { ...i, category_id: catValue } : i)).map((i) => (ids.includes(i.id) ? { ...i, sort: ids.indexOf(i.id) } : i)));
    if (active.category_id !== catValue) await put(`/shopping/items/${activeId}`, { category_id: catValue });
    await put('/shopping/items/order', { ids });
    refresh('shopping');
  };

  return (
    <DndContext sensors={sensors} collisionDetection={closestCorners} onDragEnd={onEnd}>
      <div className="item-board">
        {groups.map((g) =>
          g.items.length ? (
            <CategoryBox key={g.cat.id} cat={g.cat} items={g.items} onToggle={onToggle} onEdit={onEdit} onRemove={onRemove} />
          ) : (
            <EmptyDrop key={g.cat.id} cat={g.cat} />
          ),
        )}
      </div>
    </DndContext>
  );
}

function EmptyDrop({ cat }: { cat: Category }) {
  const { setNodeRef, isOver, active } = useDroppable({ id: `c-${cat.id}` });
  if (!active) return null; // leere Kategorien nur beim Ziehen zeigen
  return <div ref={setNodeRef} className={`cat-box empty-drop${isOver ? ' over' : ''}`}><h3>{cat.name}</h3></div>;
}

function CategoryBox({ cat, items, onToggle, onEdit, onRemove }: {
  cat: Category;
  items: ShoppingItem[];
  onToggle(i: ShoppingItem): void;
  onEdit(i: ShoppingItem): void;
  onRemove(i: ShoppingItem): void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: `c-${cat.id}` });
  return (
    <section ref={setNodeRef} className={`cat-box card${isOver ? ' over' : ''}`}>
      <h3>{cat.name}</h3>
      <SortableContext items={items.map((i) => `i-${i.id}`)} strategy={verticalListSortingStrategy}>
        <ul className="items">
          {items.map((it) => <ItemRow key={it.id} it={it} onToggle={onToggle} onEdit={onEdit} onRemove={onRemove} />)}
        </ul>
      </SortableContext>
    </section>
  );
}

function ItemRow({ it, onToggle, onEdit, onRemove }: { it: ShoppingItem; onToggle(i: ShoppingItem): void; onEdit(i: ShoppingItem): void; onRemove(i: ShoppingItem): void }) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: `i-${it.id}` });
  return (
    <li ref={setNodeRef} className={`item${isDragging ? ' dragging' : ''}`} style={{ transform: CSS.Transform.toString(transform), transition }}>
      <button className="check" onClick={() => onToggle(it)} aria-label={`${it.name} abhaken`} />
      <span className="item-text" onClick={() => onEdit(it)}>
        {it.amount != null || it.unit ? <b>{qty(it.amount, it.unit)} </b> : null}
        {it.name}
        {it.from_plan ? <span className="muted small"> · Plan</span> : null}
      </span>
      <button className="icon-btn" onClick={() => onRemove(it)} aria-label={`${it.name} löschen`} title="Habe ich noch / löschen"><Icon name="close" /></button>
      <button className="drag-handle" {...attributes} {...listeners} aria-label="Ziehen zum Sortieren oder Verschieben"><Icon name="grip" stroke={3} /></button>
    </li>
  );
}

function EditItem({ item, cats, lists, onClose }: { item: ShoppingItem; cats: Category[]; lists: ShoppingList[]; onClose(): void }) {
  const { refresh } = useStore();
  const [name, setName] = useState(item.name);
  const [amount, setAmount] = useState(item.amount == null ? '' : String(item.amount).replace('.', ','));
  const [unit, setUnit] = useState(item.unit);
  const [cat, setCat] = useState<number | null>(item.category_id);
  const [list, setList] = useState(item.list_id);
  const save = async () => {
    await put(`/shopping/items/${item.id}`, {
      name, amount: amount.trim() === '' ? null : amount, unit,
      ...(cat !== item.category_id ? { category_id: cat } : {}),
      list_id: list,
    });
    refresh('shopping');
    onClose();
  };
  return (
    <Modal title="Artikel bearbeiten" onClose={onClose}
      footer={<>
        <button className="btn danger" onClick={async () => { await del(`/shopping/items/${item.id}`); refresh('shopping'); onClose(); }}>Löschen</button>
        <button className="btn primary" onClick={save}>Speichern</button>
      </>}>
      <label className="field-label">Artikel</label>
      <input className="input" value={name} onChange={(e) => setName(e.target.value)} />
      <div className="grid-2">
        <div>
          <label className="field-label">Menge</label>
          <input className="input" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="leer = ohne Menge" />
        </div>
        <div>
          <label className="field-label">Einheit</label>
          <input className="input" value={unit} onChange={(e) => setUnit(e.target.value)} list="units-shop" />
          <datalist id="units-shop">{['g', 'kg', 'ml', 'l', 'Stk.', 'Pck.', 'Dose', 'Bund', 'Becher'].map((u) => <option key={u} value={u} />)}</datalist>
        </div>
      </div>
      <label className="field-label">Kategorie</label>
      <select className="input" value={cat ?? ''} onChange={(e) => setCat(e.target.value ? Number(e.target.value) : null)}>
        <option value="">Ohne Kategorie</option>
        {cats.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <p className="muted small">Die App merkt sich die Kategorie für diesen Artikel.</p>
      <label className="field-label">Liste</label>
      <select className="input" value={list} onChange={(e) => setList(Number(e.target.value))}>
        {lists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
      </select>
    </Modal>
  );
}

interface PreviewRow {
  key: string;
  name: string;
  amount: number | null;
  unit: string;
  category_id: number | null;
  sources: string[];
  take: boolean;
}

/** Zutaten aus dem Wochenplan: Vorschau, Vorhandenes abwählen, in eine Liste übernehmen */
function FromPlanDialog({ start, lists, cats, defaultList, onClose, onDone }: {
  start: string;
  lists: ShoppingList[];
  cats: Category[];
  defaultList?: number;
  onClose(): void;
  onDone(listId: number): void;
}) {
  const { toast, refresh } = useStore();
  const [from, setFrom] = useState(start);
  const [to, setTo] = useState(addDays(start, 6));
  const [rows, setRows] = useState<PreviewRow[] | null>(null);
  const [list, setList] = useState<number | undefined>(defaultList ?? lists[0]?.id);

  useEffect(() => {
    setRows(null);
    get<PlanIngredient[]>(`/shopping/from-plan?from=${from}&to=${to}`).then((data) =>
      setRows(
        data.flatMap((p) =>
          p.quantities.map((q, i) => ({ key: `${p.key}-${i}`, name: p.name, amount: q.amount, unit: q.unit, category_id: p.category_id, sources: p.sources, take: true })),
        ),
      ),
    );
  }, [from, to]);
  useEffect(() => {
    if (!list && lists[0]) setList(lists[0].id);
  }, [lists, list]);

  const byCat = useMemo(() => {
    const order = [...cats, { id: 0, name: 'Ohne Kategorie', sort: 999 }];
    return order
      .map((c) => ({ cat: c, rows: (rows ?? []).filter((r) => (r.category_id ?? 0) === c.id) }))
      .filter((g) => g.rows.length);
  }, [rows, cats]);

  const setRow = (key: string, patch: Partial<PreviewRow>) => setRows((r) => r!.map((x) => (x.key === key ? { ...x, ...patch } : x)));
  const chosen = (rows ?? []).filter((r) => r.take);

  const submit = async () => {
    if (!list) return;
    const r = await post<{ added: number }>('/shopping/from-plan', {
      list_id: list,
      items: chosen.map(({ name, amount, unit, category_id }) => ({ name, amount, unit, category_id })),
    });
    refresh('shopping');
    toast(`${r.added} Artikel übernommen`);
    onDone(list);
    onClose();
  };

  return (
    <Modal title="Einkaufsliste aus Wochenplan" wide onClose={onClose}
      footer={<>
        <select className="input inline" value={list} onChange={(e) => setList(Number(e.target.value))} aria-label="Zielliste">
          {lists.map((l) => <option key={l.id} value={l.id}>in „{l.name}“</option>)}
        </select>
        <button className="btn primary" disabled={!chosen.length || !list} onClick={submit}>{chosen.length} übernehmen</button>
      </>}>
      <div className="grid-2">
        <label>Von <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label>Bis <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      <p className="muted small">
        Zeitraum {dayMonth(from)} – {dayMonth(to)} Tippe an, was du noch im Haus hast, dann wird es nicht übernommen.
        Mengen kannst du direkt anpassen.
      </p>
      {rows == null ? <p className="muted">Lädt …</p> : rows.length === 0 ? <p>Im Zeitraum sind keine Rezepte mit Zutaten eingeplant.</p> : (
        <>
          <div className="row">
            <button className="btn small" onClick={() => setRows(rows.map((r) => ({ ...r, take: true })))}>Alle</button>
            <button className="btn small" onClick={() => setRows(rows.map((r) => ({ ...r, take: false })))}>Keine</button>
          </div>
          {byCat.map((g) => (
            <div key={g.cat.id} className="preview-group">
              <h3>{g.cat.name}</h3>
              <ul className="items">
                {g.rows.map((r) => (
                  <li key={r.key} className={`item${r.take ? '' : ' checked'}`}>
                    <button className={`check${r.take ? ' on' : ''}`} onClick={() => setRow(r.key, { take: !r.take })} aria-pressed={r.take} aria-label={`${r.name} übernehmen`}>{r.take && <Icon name="check" stroke={3} size={16} />}</button>
                    <AmountInput value={r.amount} onChange={(n) => setRow(r.key, { amount: n })} />
                    <span className="unit">{r.unit}</span>
                    <span className="item-text" onClick={() => setRow(r.key, { take: !r.take })}>
                      {r.name}
                      <span className="muted small"> · {r.sources.join(', ')}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </>
      )}
    </Modal>
  );
}
