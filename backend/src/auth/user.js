export const avatarUrl = (user) => user.foto_version ? `/api/perfil/avatar?v=${user.foto_version}` : null;

export const publicUser = ({ id, alias, email, puntuacion, foto_version }) => ({
  id, alias, email, puntuacion, avatarUrl: avatarUrl({ foto_version }),
});
