import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { get, post, put } from '../api';
import { AmountInput } from '../components/AmountInput';
import { Modal } from '../components/Modal';
import { Tray } from '../components/Tray';
import { formatAmount, parseIngredientLine } from '../../server/lib/units';
import { useStore } from '../store';
import { RECIPE_TYPES, type Ingredient, type Recipe, type RecipeDraft, type Step } from '../types';
import { StepSettings } from './RecipeDetail';
import { Icon } from '../components/Icon';

const TM_TEMPS = ['', '37', '40', '45', '50', '55', '60', '65', '70', '75', '80', '85', '90', '95', '98', '100', '105', '110', '115', '120', '130', '140', '150', '160', 'Varoma'];
const TM_SPEEDS = ['', 'Sanftrührstufe', '0.5', '1', '1.5', '2', '2.5', '3', '3.5', '4', '4.5', '5', '5.5', '6', '6.5', '7', '7.5', '8', '8.5', '9', '9.5', '10', 'Turbo'];
// Modi für den TM7 (Anbraten bis 160 °C); Liste bei Bedarf ergänzen
const TM_MODES = ['', 'Teig', 'Turbo', 'Anbraten', 'Dampfgaren', 'Sous-vide', 'Langsamgaren', 'Fermentieren', 'Andicken', 'Karamellisieren', 'Eier kochen', 'Reis kochen', 'Erhitzen', 'Mixen', 'Wiegen', 'Reinigen'];

const emptyDraft = (): RecipeDraft => ({
  title: '',
  description: '',
  type: 'normal',
  servings: 4,
  prep_minutes: null,
  total_minutes: null,
  image_url: null,
  source_url: null,
  source_name: null,
  category_ids: [],
  ingredients: [{ amount: null, unit: '', name: '', note: '' }],
  steps: [{ text: '' }],
});

function move<T>(arr: T[], i: number, d: number): T[] {
  const j = i + d;
  if (j < 0 || j >= arr.length) return arr;
  const c = [...arr];
  [c[i], c[j]] = [c[j], c[i]];
  return c;
}

export function RecipeEditPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const loc = useLocation();
  const { categories, refresh, toast, isParent } = useStore();
  const [d, setD] = useState<RecipeDraft | null>(id ? null : { ...emptyDraft(), ...((loc.state as any)?.draft ?? {}) });
  const [pasteOpen, setPasteOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [err, setErr] = useState('');

  useEffect(() => {
    if (id) get<Recipe>(`/recipes/${id}`).then(setD);
  }, [id]);

  if (!isParent) return <div className="page">Nur Eltern können Rezepte bearbeiten.</div>;
  if (!d) return <div className="page muted">Lädt …</div>;

  const set = <K extends keyof RecipeDraft>(k: K, v: RecipeDraft[K]) => setD({ ...d, [k]: v });
  const setIng = (i: number, patch: Partial<Ingredient>) => set('ingredients', d.ingredients.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const setStep = (i: number, patch: Partial<Step>) => set('steps', d.steps.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const save = async () => {
    if (!d.title.trim()) return setErr('Bitte einen Titel eingeben.');
    setSaving(true);
    try {
      const saved = id ? await put<Recipe>(`/recipes/${id}`, d) : await post<Recipe>('/recipes', d);
      refresh('recipes');
      toast('Rezept gespeichert');
      nav(`/rezepte/${saved.id}`, { replace: true });
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page recipe-edit">
      <header className="page-head">
        <h1>{id ? 'Rezept bearbeiten' : 'Neues Rezept'}</h1>
        <div className="row">
          <button className="btn" onClick={() => nav(-1)}>Abbrechen</button>
          <button className="btn primary" onClick={save} disabled={saving}><Icon name="save" /> Speichern</button>
        </div>
      </header>
      {err && <p className="error">{err}</p>}

      <section className="card">
        <label className="field-label">Titel</label>
        <input className="input" value={d.title} onChange={(e) => set('title', e.target.value)} placeholder="z. B. Spaghetti Bolognese" />

        <label className="field-label">Art des Rezepts</label>
        <Tray className="full">
          {RECIPE_TYPES.map((t) => (
            <button key={t.id} className={`tray-key${d.type === t.id ? ' on' : ''}`} onClick={() => set('type', t.id)} aria-pressed={d.type === t.id}>
              {t.icon} {t.label}
            </button>
          ))}
        </Tray>
        {d.type === 'thermomix' && (
          <p className="hint">Bei jedem Schritt kannst du Zeit, Temperatur, Stufe und Linkslauf wie bei Cookidoo angeben.</p>
        )}
        {d.type === 'airfryer' && <p className="hint">Bei jedem Schritt kannst du Temperatur, Zeit und „schütteln“ angeben.</p>}

        <div className="grid-3">
          <div>
            <label className="field-label">Portionen</label>
            <input className="input" type="number" min={1} value={d.servings} onChange={(e) => set('servings', Number(e.target.value) || 1)} />
          </div>
          <div>
            <label className="field-label">Arbeitszeit (Min.)</label>
            <input className="input" type="number" min={0} value={d.prep_minutes ?? ''} onChange={(e) => set('prep_minutes', e.target.value ? Number(e.target.value) : null)} />
          </div>
          <div>
            <label className="field-label">Gesamtzeit (Min.)</label>
            <input className="input" type="number" min={0} value={d.total_minutes ?? ''} onChange={(e) => set('total_minutes', e.target.value ? Number(e.target.value) : null)} />
          </div>
        </div>

        <label className="field-label">Kategorien</label>
        <div className="chips">
          {categories.map((c) => {
            const on = d.category_ids.includes(c.id);
            return (
              <button key={c.id} className={`chip${on ? ' on' : ''}`} aria-pressed={on}
                onClick={() => set('category_ids', on ? d.category_ids.filter((x) => x !== c.id) : [...d.category_ids, c.id])}>
                {c.name}
              </button>
            );
          })}
        </div>

        <label className="field-label">Beschreibung</label>
        <textarea className="input" rows={2} value={d.description} onChange={(e) => set('description', e.target.value)} />
        <label className="field-label">Bild-Link (optional)</label>
        <input className="input" type="url" value={d.image_url ?? ''} onChange={(e) => set('image_url', e.target.value || null)} />
      </section>

      <section className="card">
        <div className="row between">
          <h2>Zutaten</h2>
          <button className="btn" onClick={() => setPasteOpen(true)}><Icon name="clipboard" /> Mehrere einfügen</button>
        </div>
        <div className="ing-rows">
          {d.ingredients.map((i, idx) => (
            <div key={idx} className="ing-row">
              <AmountInput value={i.amount} onChange={(n) => setIng(idx, { amount: n })} />
              <input className="input unit" placeholder="Einheit" value={i.unit} onChange={(e) => setIng(idx, { unit: e.target.value })} list="units" />
              <input className="input name" placeholder="Zutat" value={i.name} onChange={(e) => setIng(idx, { name: e.target.value })} />
              <input className="input note" placeholder="Hinweis" value={i.note} onChange={(e) => setIng(idx, { note: e.target.value })} />
              <div className="row-actions">
                <button className="icon-btn" onClick={() => set('ingredients', move(d.ingredients, idx, -1))} aria-label="Nach oben"><Icon name="up" /></button>
                <button className="icon-btn" onClick={() => set('ingredients', move(d.ingredients, idx, 1))} aria-label="Nach unten"><Icon name="down" /></button>
                <button className="icon-btn" onClick={() => set('ingredients', d.ingredients.filter((_, j) => j !== idx))} aria-label="Entfernen"><Icon name="close" /></button>
              </div>
            </div>
          ))}
        </div>
        <datalist id="units">
          {['g', 'kg', 'ml', 'l', 'EL', 'TL', 'Stk.', 'Pck.', 'Dose', 'Bund', 'Prise', 'Zehe', 'Becher', 'Scheibe'].map((u) => <option key={u} value={u} />)}
        </datalist>
        <button className="btn" onClick={() => set('ingredients', [...d.ingredients, { amount: null, unit: '', name: '', note: '' }])}><Icon name="plus" /> Zutat</button>
      </section>

      <section className="card">
        <h2>Zubereitung</h2>
        {d.steps.map((s, idx) => (
          <div key={idx} className="step-edit">
            <div className="row between">
              <strong>Schritt {idx + 1}</strong>
              <div className="row-actions">
                <button className="icon-btn" onClick={() => set('steps', move(d.steps, idx, -1))} aria-label="Nach oben"><Icon name="up" /></button>
                <button className="icon-btn" onClick={() => set('steps', move(d.steps, idx, 1))} aria-label="Nach unten"><Icon name="down" /></button>
                <button className="icon-btn" onClick={() => set('steps', d.steps.filter((_, j) => j !== idx))} aria-label="Entfernen"><Icon name="close" /></button>
              </div>
            </div>
            <textarea className="input" rows={2} value={s.text} onChange={(e) => setStep(idx, { text: e.target.value })}
              placeholder={d.type === 'thermomix' ? 'z. B. Zwiebel in den Mixtopf geben und zerkleinern.' : 'Was ist zu tun?'} />
            {d.type === 'thermomix' && (
              <div className="tm-grid">
                <label>Min.<input className="input" type="number" min={0} value={s.tm_time_sec ? Math.floor(s.tm_time_sec / 60) : ''}
                  onChange={(e) => setStep(idx, { tm_time_sec: (Number(e.target.value) || 0) * 60 + ((s.tm_time_sec ?? 0) % 60) || null })} /></label>
                <label>Sek.<input className="input" type="number" min={0} max={59} value={s.tm_time_sec ? s.tm_time_sec % 60 : ''}
                  onChange={(e) => setStep(idx, { tm_time_sec: Math.floor((s.tm_time_sec ?? 0) / 60) * 60 + (Number(e.target.value) || 0) || null })} /></label>
                <label>Temperatur<select className="input" value={s.tm_temp ?? ''} onChange={(e) => setStep(idx, { tm_temp: e.target.value || null })}>
                  {TM_TEMPS.map((t) => <option key={t} value={t}>{t ? (/^\d+$/.test(t) ? `${t} °C` : t) : '–'}</option>)}
                </select></label>
                <label>Stufe<select className="input" value={s.tm_speed ?? ''} onChange={(e) => setStep(idx, { tm_speed: e.target.value || null })}>
                  {TM_SPEEDS.map((t) => <option key={t} value={t}>{t ? t.replace('.', ',') : '–'}</option>)}
                </select></label>
                <label>Modus<select className="input" value={s.tm_mode ?? ''} onChange={(e) => setStep(idx, { tm_mode: e.target.value || null })}>
                  {TM_MODES.map((t) => <option key={t} value={t}>{t || '–'}</option>)}
                </select></label>
                <label className="toggle"><input type="checkbox" checked={!!s.tm_reverse} onChange={(e) => setStep(idx, { tm_reverse: e.target.checked })} /> Linkslauf ↺</label>
              </div>
            )}
            {d.type === 'airfryer' && (
              <div className="tm-grid">
                <label>Temperatur (°C)<input className="input" type="number" min={40} max={230} step={5} value={s.af_temp ?? ''}
                  onChange={(e) => setStep(idx, { af_temp: e.target.value ? Number(e.target.value) : null })} /></label>
                <label>Zeit (Min.)<input className="input" type="number" min={0} value={s.af_time_min ?? ''}
                  onChange={(e) => setStep(idx, { af_time_min: e.target.value ? Number(e.target.value) : null })} /></label>
                <label className="toggle"><input type="checkbox" checked={!!s.af_shake} onChange={(e) => setStep(idx, { af_shake: e.target.checked })} /> Schütteln/Wenden</label>
              </div>
            )}
            <div className="preview"><StepSettings step={s} type={d.type} /></div>
          </div>
        ))}
        <button className="btn" onClick={() => set('steps', [...d.steps, { text: '' }])}><Icon name="plus" /> Schritt</button>
      </section>

      <div className="row end">
        <button className="btn primary" onClick={save} disabled={saving}><Icon name="save" /> Speichern</button>
      </div>

      {pasteOpen && (
        <PasteIngredients
          onClose={() => setPasteOpen(false)}
          onAdd={(list) => {
            const existing = d.ingredients.filter((x) => x.name.trim());
            set('ingredients', [...existing, ...list]);
            setPasteOpen(false);
          }}
        />
      )}
    </div>
  );
}

function PasteIngredients({ onClose, onAdd }: { onClose(): void; onAdd(list: Ingredient[]): void }) {
  const [text, setText] = useState('');
  const parsed = text.split('\n').map((l) => l.trim()).filter(Boolean).map(parseIngredientLine);
  return (
    <Modal title="Zutaten einfügen" onClose={onClose}
      footer={<><button className="btn" onClick={onClose}>Abbrechen</button><button className="btn primary" disabled={!parsed.length} onClick={() => onAdd(parsed)}>{parsed.length} übernehmen</button></>}>
      <p className="muted small">Eine Zutat pro Zeile, z. B. „200 g Mehl“ oder „1 Zwiebel, gewürfelt“.</p>
      <textarea className="input" rows={8} value={text} onChange={(e) => setText(e.target.value)} autoFocus />
      {parsed.length > 0 && (
        <ul className="ingredients small">
          {parsed.map((p, i) => (
            <li key={i}><span className="qty">{[formatAmount(p.amount), p.unit].filter(Boolean).join(' ')}</span><span>{p.name}{p.note && <span className="muted">, {p.note}</span>}</span></li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
