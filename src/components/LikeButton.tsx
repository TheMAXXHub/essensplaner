import { post } from '../api';
import { useStore } from '../store';
import { Avatar } from './Avatar';
import { Icon } from './Icon';

/** Daumen hoch für das aktive Profil, daneben die Avatare aller, die das Rezept mögen */
export function LikeButton({ recipeId, likeUserIds, compact }: { recipeId: number; likeUserIds: number[]; compact?: boolean }) {
  const { me, users, refresh } = useStore();
  const liked = !!me && likeUserIds.includes(me.id);
  const likers = users.filter((u) => likeUserIds.includes(u.id));
  return (
    <div className="likes" onClick={(e) => e.stopPropagation()}>
      <button
        className={`like-btn${liked ? ' on' : ''}`}
        aria-pressed={liked}
        aria-label={liked ? 'Gefällt mir nicht mehr' : 'Gefällt mir'}
        onClick={async (e) => {
          e.preventDefault();
          await post(`/recipes/${recipeId}/like`);
          refresh('recipes');
        }}
      >
        <Icon name="thumb" size={compact ? 16 : 18} />{!compact && <span>{liked ? 'Mag ich' : 'Mögen'}</span>}
      </button>
      <div className="likers">
        {likers.map((u) => (
          <Avatar key={u.id} user={u} size={compact ? 22 : 28} />
        ))}
      </div>
    </div>
  );
}
