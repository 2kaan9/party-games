import { useEffect, useState } from 'react';
import { AvatarOverlay } from '../../../shared/types';

interface PlayerAvatarProps {
  name: string;
  avatar?: string | null;
  overlay?: AvatarOverlay;
  isSoloCrown?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

const OVERLAY_EMOJI: Record<Exclude<AvatarOverlay, 'none'>, string> = {
  sunglasses: '😎',
  party: '🎉',
  halo: '😇',
  clown: '🤡',
};

const FALLBACK_GRADIENTS = [
  'from-indigo-500 to-violet-600',
  'from-emerald-500 to-teal-600',
  'from-rose-500 to-pink-600',
  'from-amber-500 to-orange-600',
  'from-sky-500 to-blue-600',
  'from-fuchsia-500 to-purple-600',
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

function getGradientForName(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = (hash * 31 + name.charCodeAt(i)) | 0;
  }
  const index = Math.abs(hash) % FALLBACK_GRADIENTS.length;
  return FALLBACK_GRADIENTS[index];
}

export function PlayerAvatar({
  name,
  avatar,
  overlay = 'none',
  isSoloCrown = false,
  size = 'md',
}: PlayerAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatar]);

  const sizeClass =
    size === 'sm'
      ? 'h-8 w-8 text-xs'
      : size === 'lg'
      ? 'h-12 w-12 text-base'
      : 'h-10 w-10 text-sm';

  const badgeSizeClass =
    size === 'sm'
      ? '-top-1.5 -right-1.5 text-xs'
      : size === 'lg'
      ? '-top-2 -right-2 text-base'
      : '-top-1.5 -right-1.5 text-sm';

  const cleanAvatar = avatar?.trim() ?? '';
  const avatarSrc =
    cleanAvatar.length > 0
      ? cleanAvatar.startsWith('/') || cleanAvatar.startsWith('http')
        ? cleanAvatar
        : `/avatars/${cleanAvatar}`
      : null;

  const badgeEmoji = isSoloCrown
    ? '👑'
    : overlay !== 'none'
    ? OVERLAY_EMOJI[overlay]
    : null;

  const badgeTitle = isSoloCrown
    ? 'Aktuelle Nr. 1 im Solo-Ranking'
    : overlay !== 'none'
    ? `Overlay: ${overlay}`
    : undefined;

  return (
    <div className={`relative inline-flex shrink-0 ${sizeClass}`}>
      <div
        className={`flex h-full w-full items-center justify-center overflow-hidden rounded-full border-2 font-extrabold text-white shadow-sm ${
          isSoloCrown
            ? 'border-amber-400 ring-2 ring-amber-400/30'
            : 'border-slate-700'
        } ${
          !avatarSrc || imgFailed
            ? `bg-gradient-to-br ${getGradientForName(name)}`
            : 'bg-slate-900'
        }`}
      >
        {avatarSrc && !imgFailed ? (
          <img
            src={avatarSrc}
            alt={name}
            onError={() => setImgFailed(true)}
            className="h-full w-full object-cover"
          />
        ) : (
          <span>{getInitials(name)}</span>
        )}
      </div>

      {badgeEmoji && (
        <span
          title={badgeTitle}
          className={`pointer-events-none absolute flex items-center justify-center rounded-full bg-slate-950/90 px-0.5 leading-none shadow ring-1 ring-slate-700 ${badgeSizeClass}`}
        >
          {badgeEmoji}
        </span>
      )}
    </div>
  );
}
