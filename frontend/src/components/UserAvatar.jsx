import { useState } from 'react';

export default function UserAvatar({ user, size = 48, className = 'profile-avatar', alt }) {
  const [failedUrl, setFailedUrl] = useState(null);
  const url = user?.avatarUrl;
  return <img className={className} src={url && url !== failedUrl ? url : '/avatar-default.svg'}
    width={size} height={size} alt={alt ?? (user ? `Avatar de ${user.alias}` : 'Avatar de usuario predeterminado')}
    onError={() => { if (url) setFailedUrl(url); }} />;
}
