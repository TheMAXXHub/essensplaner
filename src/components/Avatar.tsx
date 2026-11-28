import type { User } from '../types';

export function Avatar({ user, size = 36, onClick, title }: { user: Pick<User, 'avatar' | 'color' | 'name'>; size?: number; onClick?(): void; title?: string }) {
  const style = { width: size, height: size, fontSize: size * 0.55, background: user.color };
  const content = <span aria-hidden>{user.avatar}</span>;
  return onClick ? (
    <button className="avatar" style={style} onClick={onClick} title={title ?? user.name} aria-label={title ?? user.name}>
      {content}
    </button>
  ) : (
    <span className="avatar" style={style} title={title ?? user.name}>
      {content}
    </span>
  );
}
