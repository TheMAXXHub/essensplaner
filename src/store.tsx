import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { apiUrl, get, getStoredUserId, storeUserId } from './api';
import type { Category, RecipeSummary, User } from './types';

type Topic = 'users' | 'recipes' | 'categories' | 'plan' | 'shopping';

interface Store {
  users: User[];
  me: User | null;
  isParent: boolean;
  setMe(id: number | null): void;
  categories: Category[];
  recipes: RecipeSummary[];
  versions: Record<Topic, number>;
  refresh(topic: Topic): void;
  toast(msg: string): void;
  loaded: boolean;
}

const Ctx = createContext<Store>(null as any);
export const useStore = () => useContext(Ctx);

/** Lädt Daten neu, sobald sich ein Thema (Live-Update) ändert */
export function useLive<T>(topic: Topic, loader: () => Promise<T>, deps: unknown[] = []): [T | undefined, () => void] {
  const { versions } = useStore();
  const [data, setData] = useState<T>();
  const [n, setN] = useState(0);
  useEffect(() => {
    let alive = true;
    loader().then((d) => alive && setData(d)).catch(() => {});
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [versions[topic], n, ...deps]);
  return [data, () => setN((x) => x + 1)];
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [users, setUsers] = useState<User[]>([]);
  const [meId, setMeId] = useState<number | null>(getStoredUserId());
  const [categories, setCategories] = useState<Category[]>([]);
  const [recipes, setRecipes] = useState<RecipeSummary[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [versions, setVersions] = useState<Record<Topic, number>>({ users: 0, recipes: 0, categories: 0, plan: 0, shopping: 0 });
  const [toasts, setToasts] = useState<{ id: number; msg: string }[]>([]);
  const toastId = useRef(0);

  const refresh = useCallback((t: Topic) => setVersions((v) => ({ ...v, [t]: v[t] + 1 })), []);

  useEffect(() => {
    get<User[]>('/users').then((u) => {
      setUsers(u);
      setLoaded(true);
    });
  }, [versions.users]);
  useEffect(() => {
    get<Category[]>('/recipe-categories').then(setCategories);
  }, [versions.categories]);
  useEffect(() => {
    get<RecipeSummary[]>('/recipes').then(setRecipes);
  }, [versions.recipes, versions.categories]);

  // Live-Updates von anderen Geräten
  useEffect(() => {
    const es = new EventSource(apiUrl('/events'));
    es.onmessage = (e) => {
      try {
        const { topic } = JSON.parse(e.data);
        refresh(topic);
      } catch {}
    };
    return () => es.close();
  }, [refresh]);

  const me = users.find((u) => u.id === meId) ?? null;

  const value = useMemo<Store>(
    () => ({
      users,
      me,
      isParent: me?.role === 'parent',
      setMe: (id) => {
        storeUserId(id);
        setMeId(id);
      },
      categories,
      recipes,
      versions,
      refresh,
      loaded,
      toast: (msg) => {
        const id = ++toastId.current;
        setToasts((t) => [...t, { id, msg }]);
        setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3500);
      },
    }),
    [users, me, categories, recipes, versions, refresh, loaded],
  );

  return (
    <Ctx.Provider value={value}>
      {children}
      <div className="toasts" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            {t.msg}
          </div>
        ))}
      </div>
    </Ctx.Provider>
  );
}
