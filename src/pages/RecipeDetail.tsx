import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { del, get } from '../api';
import { LikeButton } from '../components/LikeButton';
import { ConfirmButton } from '../components/ConfirmButton';
import { Modal } from '../components/Modal';
import { PlanDialog, Stepper } from '../components/PlanDialog';
import { formatAmount } from '../../server/lib/units';
import { formatTmSettings } from '../../server/lib/thermomix';
import { useLive, useStore } from '../store';
import { RECIPE_TYPES, type Recipe, type Step } from '../types';
import { Icon } from '../components/Icon';

export function StepSettings({ step, type }: { step: Step; type: Recipe['type'] }) {
  if (type === 'thermomix') {
    const s = formatTmSettings(step);
    return s ? <span className="tm-settings">{s}</span> : null;
  }
  if (type === 'airfryer' && (step.af_temp || step.af_time_min)) {
    return (
      <span className="af-settings">
        {[step.af_time_min && `${step.af_time_min} Min.`, step.af_temp && `${step.af_temp} °C`, step.af_shake && 'zwischendurch schütteln']
          .filter(Boolean)
          .join(' / ')}
      </span>
    );
  }
  return null;
}

export function RecipeDetailPage() {
  const { id } = useParams();
  const nav = useNavigate();
  const { isParent, categories, toast, refresh } = useStore();
  const [recipe] = useLive<Recipe>('recipes', () => get(`/recipes/${id}`), [id]);
  const [servings, setServings] = useState<number | null>(null);
  const [planOpen, setPlanOpen] = useState(false);
  const [exportText, setExportText] = useState<string | null>(null);

  useEffect(() => {
    if (recipe && servings == null) setServings(recipe.servings);
  }, [recipe, servings]);

  if (!recipe) return <div className="page muted">Lädt …</div>;
  const factor = (servings ?? recipe.servings) / recipe.servings;
  const type = RECIPE_TYPES.find((t) => t.id === recipe.type)!;

  return (
    <div className="page recipe-detail">
      <header className="page-head">
        <button className="btn" onClick={() => nav(-1)}><Icon name="left" /> Zurück</button>
        <div className="row">
          {recipe.type === 'thermomix' && (
            <button className="btn" onClick={async () => setExportText(await get(`/recipes/${recipe.id}/cookidoo`))}>
              <Icon name="export" /> Für Cookidoo
            </button>
          )}
          {isParent && <Link className="btn" to={`/rezepte/${recipe.id}/bearbeiten`}><Icon name="edit" /> Bearbeiten</Link>}
          <button className="btn primary" onClick={() => setPlanOpen(true)}><Icon name="calendar" /> Einplanen</button>
        </div>
      </header>

      {recipe.image_url && <img className="hero" src={recipe.image_url} alt="" />}
      <h1>{recipe.title}</h1>
      <div className="row wrap muted">
        <span className={`badge type-${recipe.type}`}>{type.icon} {type.label}</span>
        {recipe.prep_minutes ? <span>Arbeitszeit {recipe.prep_minutes} Min.</span> : null}
        {recipe.total_minutes ? <span>Gesamt {recipe.total_minutes} Min.</span> : null}
        {recipe.category_ids.map((c) => (
          <span key={c} className="tag">{categories.find((x) => x.id === c)?.name}</span>
        ))}
      </div>
      {recipe.description && <p>{recipe.description}</p>}
      <LikeButton recipeId={recipe.id} likeUserIds={recipe.like_user_ids} />

      <div className="detail-cols">
        <section className="card">
          <div className="row between">
            <h2>Zutaten</h2>
            <Stepper value={servings ?? recipe.servings} onChange={setServings} />
          </div>
          <p className="muted small">für {servings} Portionen</p>
          <ul className="ingredients">
            {recipe.ingredients.map((i, idx) => (
              <li key={idx}>
                <span className="qty">{[formatAmount(i.amount == null ? null : i.amount * factor), i.unit].filter(Boolean).join(' ')}</span>
                <span>{i.name}{i.note && <span className="muted">, {i.note}</span>}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="card">
          <h2>Zubereitung</h2>
          <ol className="steps">
            {recipe.steps.map((s, idx) => (
              <li key={idx}>
                <p>{s.text}</p>
                <StepSettings step={s} type={recipe.type} />
              </li>
            ))}
          </ol>
        </section>
      </div>

      {recipe.source_url && (
        <p className="muted small">
          Quelle: <a href={recipe.source_url} target="_blank" rel="noreferrer">{recipe.source_name ?? recipe.source_url}</a>
        </p>
      )}
      {isParent && (
        <ConfirmButton
          question={`„${recipe.title}“ wirklich löschen?`}
          onConfirm={async () => {
            await del(`/recipes/${recipe.id}`);
            refresh('recipes');
            toast('Rezept gelöscht');
            nav('/rezepte');
          }}
        >
          <Icon name="trash" /> Rezept löschen
        </ConfirmButton>
      )}

      {planOpen && <PlanDialog recipeId={recipe.id} title={recipe.title} servings={servings ?? recipe.servings} onClose={() => setPlanOpen(false)} />}
      {exportText != null && (
        <Modal
          title="Für Cookidoo vorbereitet"
          wide
          onClose={() => setExportText(null)}
          footer={
            <button
              className="btn primary"
              onClick={async () => {
                await navigator.clipboard?.writeText(exportText);
                toast('In die Zwischenablage kopiert');
              }}
            >
              <Icon name="clipboard" /> Kopieren
            </button>
          }
        >
          <p className="muted small">
            Cookidoo bietet keine offizielle Schnittstelle. Öffne in Cookidoo „Meine Rezepte → Erstellte Rezepte → Neues Rezept“
            und übernimm Zutaten und Schritte von hier. Die Einstellungen (Zeit / Temperatur / Stufe) stehen jeweils am Ende des Schritts.
          </p>
          <pre className="export">{exportText}</pre>
        </Modal>
      )}
    </div>
  );
}
