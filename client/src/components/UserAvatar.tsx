import { useEffect, useState } from 'react';

interface UserAvatarProps {
  nickname: string;
  avatarColor?: string;
  avatarUrl?: string | null;
  className?: string;
  textClassName?: string;
  roundedClassName?: string;
}

export function UserAvatar({
  nickname,
  avatarColor = 'linear-gradient(135deg,#38bdf8,#6366f1)',
  avatarUrl,
  className = 'h-10 w-10',
  textClassName = 'text-sm font-bold',
  roundedClassName = 'rounded-full',
}: UserAvatarProps) {
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setImgFailed(false);
  }, [avatarUrl]);

  const showImg = Boolean(avatarUrl && !imgFailed);

  return (
    <div
      className={`theme-preserve-white relative flex shrink-0 items-center justify-center overflow-hidden text-white select-none ${roundedClassName} ${className}`}
      style={showImg ? undefined : { background: avatarColor }}
    >
      {showImg ? (
        <img
          src={avatarUrl!}
          alt={nickname}
          onError={() => setImgFailed(true)}
          className="h-full w-full object-cover"
          crossOrigin="anonymous"
        />
      ) : (
        <span className={textClassName}>{(nickname || '星').slice(0, 1)}</span>
      )}
    </div>
  );
}
