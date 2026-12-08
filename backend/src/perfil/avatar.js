import sharp from 'sharp';

export const maxAvatarBytes = 2 * 1024 * 1024;
export async function normalizeAvatar(value) {
  if (typeof value !== 'string' || value.length > Math.ceil(maxAvatarBytes / 3) * 4 + 40) return null;
  const match = /^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);
  if (!match) return null;
  const input = Buffer.from(match[2], 'base64');
  if (!input.length || input.length > maxAvatarBytes || input.toString('base64') !== match[2]) return null;
  // Se comprueba la firma antes de pasar el archivo al decodificador: no se admiten SVG.
  const format = input.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) ? 'png'
    : input[0] === 0xff && input[1] === 0xd8 && input[2] === 0xff ? 'jpeg'
      : input.toString('ascii', 0, 4) === 'RIFF' && input.toString('ascii', 8, 12) === 'WEBP' ? 'webp' : null;
  if (!format || format !== match[1]) return null;
  try {
    const image = sharp(input, { limitInputPixels: 16_000_000, failOn: 'warning' });
    const metadata = await image.metadata();
    if (metadata.format !== format || (metadata.pages || 1) !== 1) return null;
    // Corrige orientación, recorta al centro y elimina metadatos al recodificar.
    const output = await image.rotate().resize(256, 256, { fit: 'cover', position: 'centre' }).webp({ quality: 85 }).toBuffer();
    return output.length <= 131072 ? output : null;
  } catch { return null; }
}
