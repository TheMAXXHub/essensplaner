import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { post } from '../api';
import { LikeButton } from '../components/LikeButton';
import { Modal } from '../components/Modal';
import { Tray } from '../components/Tray';
import { useStore } from '../store';
import { RECIPE_TYPES, type RecipeSummary, type RecipeType } from '../types';
import { Icon } from '../components/Icon';

export function RecipeCard({ r, onClick }: { r: RecipeSummary; onClick?(): void }) {
  const type = RECIPE_TYPES.find((t) => t.id === r.type)!;
  return (
    <article className="recipe-card" onClick={onClick}>
      <div className="recipe-img" style={r.image_url ? { backgroundImage: `url("${r.image_url}")` } : undefined}>
        {!r.image_url && <span aria-hidden>{type.icon}</span>}
        {r.type !== 'normal' && <span className={`badge type-${r.type}`}>{type.label}</span>}
      </div>
      <div className="recipe-body">
        <h3>{r.title}</h3>
        <div className="muted small">
          {r.total_minutes ? <><Icon name="clock" size={14} /> {r.total_minutes} Min. · </> : ''}
          {r.servings} Portionen{r.source_name ? ` · ${r.source_name}` : ''}
        </div>
        <LikeButton recipeId={r.id} likeUserIds={r.like_user_ids} compact />
      </div>
    </article>
  );
}

export function RecipesPage() {
  const { recipes, categories, me, isParent } = useStore();
  const nav = useNavigate();
  const [q, setQ] = useState('');
  const [cat, setCat] = useState<number | null>(null);
  const [type, setType] = useState<RecipeType | null>(null);
  const [onlyLiked, setOnlyLiked] = useState(false);
  const [importOpen, setImportOpen] = useState(false);

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return recipes.filter(
      (r) =>
        (!needle || r.title.toLowerCase().includes(needle) || r.description.toLowerCase().includes(needle)) &&
        (!cat || r.category_ids.includes(cat)) &&
        (!type || r.type === type) &&
        (!onlyLiked || (me && r.like_user_ids.includes(me.id))),
    );
  }, [recipes, q, cat, type, onlyLiked, me]);

  return (
    <div className="page">
      <header className="page-head">
        <h1>{isParent ? 'Rezepte' : `Hallo ${me?.name}! Was magst du?`}</h1>
        {isParent && (
          <div className="row">
            <button className="btn" onClick={() => setImportOpen(true)}><Icon name="link" /> Per Link</button>
            <Link className="btn primary" to="/rezepte/neu"><Icon name="plus" /> Neues Rezept</Link>
          </div>
        )}
      </header>
      <input className="input search" placeholder="Suchen …" value={q} onChange={(e) => setQ(e.target.value)} type="search" />
      <div className="filters">
        <div className="chips">
        <button className={`chip${onlyLiked ? ' on' : ''}`} onClick={() => setOnlyLiked(!onlyLiked)}><Icon name="thumb" size={16} /> Meine Lieblinge</button>
        {RECIPE_TYPES.filter((t) => t.id !== 'normal').map((t) => (
          <button key={t.id} className={`chip${type === t.id ? ' on' : ''}`} onClick={() => setType(type === t.id ? null : t.id)}>
            {t.icon} {t.label}
          </button>
        ))}
        </div>
        <Tray aria-label="Kategorie">
          <button className={`tray-key${cat === null ? ' on' : ''}`} onClick={() => setCat(null)}>Alle</button>
          {categories.map((c) => (
            <button key={c.id} className={`tray-key${cat === c.id ? ' on' : ''}`} onClick={() => setCat(cat === c.id ? null : c.id)}>
              {c.name}
            </button>
          ))}
        </Tray>
      </div>
      {list.length === 0 ? (
        <div className="empty">
          <p>{recipes.length ? 'Keine Rezepte für diese Auswahl.' : 'Noch keine Rezepte. Lege eins an oder importiere es per Link.'}</p>
        </div>
      ) : (
        <div className="recipe-grid">
          {list.map((r) => (
            <RecipeCard key={r.id} r={r} onClick={() => nav(`/rezepte/${r.id}`)} />
          ))}
        </div>
      )}
      {importOpen && <ImportDialog onClose={() => setImportOpen(false)} />}
    </div>
  );
}

function ImportDialog({ onClose }: { onClose(): void }) {
  const nav = useNavigate();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const run = async () => {
    setBusy(true);
    setErr('');
    try {
      const draft = await post('/recipes/import', { url });
      nav('/rezepte/neu', { state: { draft } });
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Modal
      title="Rezept per Link importieren"
      onClose={onClose}
      footer={
        <>
          <button className="btn" onClick={onClose}>Abbrechen</button>
          <button className="btn primary" disabled={!url || busy} onClick={run}>{busy ? 'Lädt …' : 'Importieren'}</button>
        </>
      }
    >
      <p className="muted">
        Funktioniert mit Chefkoch und den meisten Rezeptseiten. Du kannst das Rezept vor dem Speichern noch anpassen,
        z. B. als Thermomix-Rezept markieren.
      </p>
      <input className="input" type="url" placeholder="https://www.chefkoch.de/rezepte/…" value={url} onChange={(e) => setUrl(e.target.value)} autoFocus />
      {err && <p className="error">{err}</p>}
    </Modal>
  );
}
