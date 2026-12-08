import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
export function authenticatorUri(secret, account) {
  const issuer = 'LeetBattle';
  const parameters = new URLSearchParams({ secret, issuer, algorithm: 'SHA1', digits: '6', period: '30' });
  return `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(account)}?${parameters}`;
}

export function newSecret() {
  return [...randomBytes(32)].map((byte) => alphabet[byte & 31]).join('');
}
function decode(secret) {
  let bits = '';
  for (const char of secret) bits += alphabet.indexOf(char).toString(2).padStart(5, '0');
  return Buffer.from(bits.match(/.{8}/g).map((byte) => parseInt(byte, 2)));
}
export function totp(secret, step = Math.floor(Date.now() / 30000)) {
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(step));
  const hash = createHmac('sha1', decode(secret)).update(counter).digest();
  const offset = hash[19] & 15;
  return String((hash.readUInt32BE(offset) & 0x7fffffff) % 1000000).padStart(6, '0');
}
export function matchingStep(secret, code, lastStep = -1, now = Date.now()) {
  if (typeof code !== 'string' || !/^\d{6}$/.test(code)) return null;
  const current = Math.floor(now / 30000);
  for (const step of [current, current - 1, current + 1]) {
    if (step > Number(lastStep) && timingSafeEqual(Buffer.from(code), Buffer.from(totp(secret, step)))) return step;
  }
  return null;
}
export function secretVault(keyMaterial) {
  const key = createHash('sha256').update(`leetbattle:totp:${keyMaterial}`).digest();
  return {
    encrypt(secret) {
      const iv = randomBytes(12);
      const cipher = createCipheriv('aes-256-gcm', key, iv);
      const encrypted = Buffer.concat([cipher.update(secret, 'utf8'), cipher.final()]);
      return Buffer.concat([iv, cipher.getAuthTag(), encrypted]).toString('base64');
    },
    decrypt(value) {
      const buffer = Buffer.from(value, 'base64');
      const decipher = createDecipheriv('aes-256-gcm', key, buffer.subarray(0, 12));
      decipher.setAuthTag(buffer.subarray(12, 28));
      return Buffer.concat([decipher.update(buffer.subarray(28)), decipher.final()]).toString('utf8');
    },
  };
}
export const recoveryHash = (code) => createHash('sha256').update(code.replaceAll('-', '').toLowerCase()).digest('hex');
export function recoveryCodes() {
  return Array.from({ length: 8 }, () => randomBytes(8).toString('hex').match(/.{4}/g).join('-'));
}

// La actualización condicional impide reutilizar códigos, incluso con peticiones concurrentes.
export async function consumeSecondFactor(pool, vault, user, code) {
  if (!user.totp_secreto || typeof code !== 'string' || code.length > 32) return false;
  const step = matchingStep(vault.decrypt(user.totp_secreto), code, user.totp_ultimo_paso);
  const result = step !== null
    ? await pool.query(`UPDATE public.usuarios SET totp_ultimo_paso = $2
        WHERE id = $1 AND totp_secreto = $3 AND totp_ultimo_paso < $2 AND version_seguridad = $4 RETURNING id`,
      [user.id, step, user.totp_secreto, user.version_seguridad])
    : await pool.query(`UPDATE public.usuarios SET codigos_recuperacion = array_remove(codigos_recuperacion, $2)
        WHERE id = $1 AND $2 = ANY(codigos_recuperacion) AND totp_secreto = $3 AND version_seguridad = $4 RETURNING id`,
      [user.id, recoveryHash(code), user.totp_secreto, user.version_seguridad]);
  return result.rowCount === 1;
}
