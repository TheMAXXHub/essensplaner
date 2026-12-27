import { useState } from 'react';
import { BASE_PATH, del, get, post, put } from '../api';
import { Avatar } from '../components/Avatar';
import { ConfirmButton } from '../components/ConfirmButton';
import { Modal } from '../components/Modal';
import { Tray } from '../components/Tray';
import { SortableList } from '../components/SortableList';
import { useLive, useStore } from '../store';
import type { Category, Role, User } from '../types';
import { Icon } from '../components/Icon';

const AVATARS = ['👩‍🍳', '👨‍🍳', '👩', '👨', '👧', '👦', '🧒', '👶', '👵', '👴', '🦊', '🐻', '🐼', '🐱', '🐶', '🦄', '🦖', '🐸', '🐧', '🚀', '⚽', '🌻'];
const COLORS = ['#B08458', '#8E9B76', '#C47E57', '#D3BC97', '#B98B80', '#8593A0', '#A39761', '#7A5E47'];

export interface ProfileData {
  name: string;
  role: Role;
  avatar: string;
  color: string;
  pin?: string;
}

export function ProfileForm({ initial, onSave, lockRole, hasPin }: { initial: ProfileData; onSave(d: ProfileData): Promise<void>; lockRole?: boolean; hasPin?: boolean }) {
  const [d, setD] = useState<ProfileData>(initial);
  const [pin, setPin] = useState('');
  const [removePin, setRemovePin] = useState(false);
  const [err, setErr] = useState('');
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!d.name.trim()) return setErr('Bitte einen Namen eingeben.');
        try {
          await onSave({ ...d, ...(pin ? { pin } : removePin ? { pin: '' } : {}) });
        } catch (e: any) {
          setErr(e.message);
        }
      }}
    >
      <div className="row center-v">
        <Avatar user={d} size={64} />
        <input className="input grow" placeholder="Name" value={d.name} onChange={(e) => setD({ ...d, name: e.target.value })} autoFocus />
      </div>
      {!lockRole && (
        <>
          <label className="field-label">Rolle</label>
          <Tray className="full">
            <button type="button" className={`tray-key${d.role === 'parent' ? ' on' : ''}`} onClick={() => setD({ ...d, role: 'parent' })}>Eltern – darf alles</button>
            <button type="button" className={`tray-key${d.role === 'child' ? ' on' : ''}`} onClick={() => setD({ ...d, role: 'child' })}>Kind – ansehen & liken</button>
          </Tray>
        </>
      )}
      <label className="field-label">Bild</label>
      <div className="emoji-grid">
        {AVATARS.map((a) => (
          <button type="button" key={a} className={`emoji${d.avatar === a ? ' on' : ''}`} onClick={() => setD({ ...d, avatar: a })}>{a}</button>
        ))}
      </div>
      <label className="field-label">Farbe</label>
      <div className="row wrap">
        {COLORS.map((c) => (
          <button type="button" key={c} className={`swatch${d.color === c ? ' on' : ''}`} style={{ background: c }} onClick={() => setD({ ...d, color: c })} aria-label={`Farbe ${c}`} />
        ))}
      </div>
      <label className="field-label">PIN (optional){hasPin ? ' – gesetzt' : ''}</label>
      <input className="input" inputMode="numeric" type="password" placeholder={hasPin ? 'Neue PIN' : 'z. B. 1234'} value={pin} onChange={(e) => setPin(e.target.value)} />
      {hasPin && (
        <label className="toggle"><input type="checkbox" checked={removePin} onChange={(e) => setRemovePin(e.target.checked)} /> PIN entfernen</label>
      )}
      {err && <p className="error">{err}</p>}
      <button className="btn primary block">Speichern</button>
    </form>
  );
}

/** Wiederverwendbare Verwaltung für benannte, sortierbare Einträge */
function NamedListEditor({ title, items, basePath, topic, placeholder, canDelete }: {
  title: string;
  items: { id: number; name: string }[];
  basePath: string;
  topic: 'categories' | 'shopping';
  placeholder: string;
  canDelete: boolean;
}) {
  const { refresh } = useStore();
  const [name, setName] = useState('');
  const [editing, setEditing] = useState<number | null>(null);
  const [editName, setEditName] = useState('');
  return (
    <section className="card">
      <h2>{title}</h2>
      <SortableList
        items={items}
        onReorder={async (ids) => {
          await put(`${basePath}/order`, { ids });
          refresh(topic);
        }}
        render={(it, handle) => (
          <div className="named-row">
            {handle}
            {editing === it.id ? (
              <form className="row grow" onSubmit={async (e) => {
                e.preventDefault();
                await put(`${basePath}/${it.id}`, { name: editName });
                setEditing(null);
                refresh(topic);
              }}>
                <input className="input grow" value={editName} onChange={(e) => setEditName(e.target.value)} autoFocus />
                <button className="btn primary">OK</button>
              </form>
            ) : (
              <>
                <span className="grow">{it.name}</span>
                <button className="icon-btn" onClick={() => { setEditing(it.id); setEditName(it.name); }} aria-label={`${it.name} umbenennen`}><Icon name="edit" /></button>
                {canDelete && (
                  <ConfirmButton className="icon-btn" label={`${it.name} löschen`} question="Löschen?" onConfirm={async () => {
                    await del(`${basePath}/${it.id}`);
                    refresh(topic);
                  }}><Icon name="trash" /></ConfirmButton>
                )}
              </>
            )}
          </div>
        )}
      />
      <form className="row" onSubmit={async (e) => {
        e.preventDefault();
        if (!name.trim()) return;
        await post(basePath, { name: name.trim() });
        setName('');
        refresh(topic);
      }}>
        <input className="input grow" placeholder={placeholder} value={name} onChange={(e) => setName(e.target.value)} />
        <button className="btn" disabled={!name.trim()} aria-label="Hinzufügen"><Icon name="plus" /></button>
      </form>
    </section>
  );
}

export function SettingsPage() {
  const { users, me, isParent, categories, refresh, setMe } = useStore();
  const [lists] = useLive<{ id: number; name: string }[]>('shopping', () => get('/shopping/lists'));
  const [shopCats] = useLive<Category[]>('shopping', () => get('/shopping/categories'));
  const [editUser, setEditUser] = useState<User | 'new' | null>(null);

  return (
    <div className="page settings">
      <header className="page-head">
        <h1>Einstellungen</h1>
        <button className="btn" onClick={() => setMe(null)}>Profil wechseln</button>
      </header>

      <section className="card">
        <h2>Familie</h2>
        <ul className="plain">
          {users.map((u) => (
            <li key={u.id} className="named-row">
              <Avatar user={u} />
              <span className="grow">
                {u.name} <span className="muted small">· {u.role === 'parent' ? 'Eltern' : 'Kind'}{u.has_pin ? ' · PIN' : ''}{u.id === me?.id ? ' · du' : ''}</span>
              </span>
              {isParent && <button className="icon-btn" onClick={() => setEditUser(u)} aria-label={`${u.name} bearbeiten`}><Icon name="edit" /></button>}
              {isParent && u.id !== me?.id && (
                <ConfirmButton className="icon-btn" label={`${u.name} löschen`} question="Profil löschen?" onConfirm={async () => {
                  await del(`/users/${u.id}`);
                  refresh('users');
                }}><Icon name="trash" /></ConfirmButton>
              )}
            </li>
          ))}
        </ul>
        {isParent && <button className="btn" onClick={() => setEditUser('new')}><Icon name="plus" /> Familienmitglied</button>}
      </section>

      {isParent && (
        <NamedListEditor title="Rezeptkategorien" items={categories} basePath="/recipe-categories" topic="categories" placeholder="Neue Kategorie, z. B. Grillen" canDelete />
      )}
      <NamedListEditor title="Einkaufslisten (Läden)" items={lists ?? []} basePath="/shopping/lists" topic="shopping" placeholder="Neue Liste, z. B. Drogerie" canDelete={isParent} />
      <NamedListEditor title="Einkaufskategorien" items={shopCats ?? []} basePath="/shopping/categories" topic="shopping" placeholder="Neue Kategorie, z. B. Bio-Laden" canDelete={isParent} />

      <section className="card">
        <h2>Home Assistant</h2>
        <p className="small">
          Für das Familiendashboard eine <b>Webseiten-Karte</b> (iframe) mit dieser Adresse anlegen. <code>?kiosk=1</code> blendet Logo
          und Profilwechsel aus und vergrößert die Bedienelemente.
        </p>
        <pre className="export">{`${location.origin}${BASE_PATH}plan?kiosk=1`}</pre>
      </section>

      {editUser && (
        <Modal title={editUser === 'new' ? 'Neues Familienmitglied' : `${editUser.name} bearbeiten`} onClose={() => setEditUser(null)}>
          <ProfileForm
            initial={editUser === 'new' ? { name: '', role: 'child', avatar: '🧒', color: '#8593A0' } : editUser}
            hasPin={editUser !== 'new' && editUser.has_pin}
            onSave={async (data) => {
              if (editUser === 'new') await post('/users', data);
              else await put(`/users/${editUser.id}`, data);
              refresh('users');
              setEditUser(null);
            }}
          />
        </Modal>
      )}
    </div>
  );
}
