const rememberedSessionAge = 7 * 24 * 60 * 60 * 1000;

export function setSessionPersistence(session, rememberMe) {
  session.rememberMe = rememberMe === true;
  session.cookie.maxAge = session.rememberMe ? rememberedSessionAge : null;
}
