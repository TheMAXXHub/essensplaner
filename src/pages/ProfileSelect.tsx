import { useState } from 'react';
import { post } from '../api';
import { Avatar } from '../components/Avatar';
import { Modal } from '../components/Modal';
import { useStore } from '../store';
import type { User } from '../types';
import { ProfileForm } from './Settings';
import { Icon } from '../components/Icon';

/** Profilauswahl beim Start – wie bei einem Streamingdienst */
export function ProfileSelect() {
  const { users, setMe, refresh } = useStore();
  const [pinFor, setPinFor] = useState<User | null>(null);
  const [pin, setPin] = useState('');
  const [err, setErr] = useState('');

  if (users.length === 0) {
    return (
      <div className="center">
        <div className="card narrow">
          <span className="brand-mark big"><Icon name="logo" size={30} /></span>
      <h1>Willkommen!</h1>
          <p>Lege zuerst dein eigenes Profil an. Weitere Familienmitglieder kannst du danach in den Einstellungen hinzufügen.</p>
          <ProfileForm
            initial={{ name: '', role: 'parent', avatar: '👩‍🍳', color: '#B08458' }}
            lockRole
            onSave={async (data) => {
              const u = await post<User>('/users', data);
              refresh('users');
              setMe(u.id);
            }}
          />
        </div>
      </div>
    );
  }

  const choose = (u: User) => {
    if (u.has_pin) {
      setPinFor(u);
      setPin('');
      setErr('');
    } else setMe(u.id);
  };

  return (
    <div className="center">
      <div className="profile-select">
        <h1>Wer bist du?</h1>
        <div className="profile-grid">
          {users.map((u) => (
            <button key={u.id} className="profile-tile" onClick={() => choose(u)}>
              <Avatar user={u} size={96} />
              <span>{u.name}</span>
            </button>
          ))}
        </div>
      </div>
      {pinFor && (
        <Modal title={`PIN für ${pinFor.name}`} onClose={() => setPinFor(null)}>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                await post(`/users/${pinFor.id}/login`, { pin });
                setMe(pinFor.id);
              } catch (e: any) {
                setErr(e.message);
              }
            }}
          >
            <input className="input pin" inputMode="numeric" type="password" autoFocus value={pin} onChange={(e) => setPin(e.target.value)} />
            {err && <p className="error">{err}</p>}
            <button className="btn primary block">Anmelden</button>
          </form>
        </Modal>
      )}
    </div>
  );
}
