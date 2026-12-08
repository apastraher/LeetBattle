import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { chromium } from '@playwright/test';

// Reutiliza el navegador de las pruebas, sin añadir dependencias de imágenes.
const browser = await chromium.launch({
  channel: process.env.PLAYWRIGHT_BROWSER_CHANNEL || (process.platform === 'win32' ? 'msedge' : undefined),
});
let originalBytes = 0;
let optimizedBytes = 0;
try {
  const page = await browser.newPage();
  await mkdir(new URL('../frontend/public/rangos/', import.meta.url), { recursive: true });
  for (const name of ['Bronce', 'Plata', 'Oro', 'Diamante', 'Maestro']) {
    const source = await readFile(new URL(`../docs/diseno/rangos/${name}.png`, import.meta.url));
    const dataUrl = await page.evaluate(async (base64) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const sourceCanvas = document.createElement('canvas');
      sourceCanvas.width = image.width;
      sourceCanvas.height = image.height;
      const context = sourceCanvas.getContext('2d');
      context.drawImage(image, 0, 0);
      const pixels = context.getImageData(0, 0, image.width, image.height).data;
      let left = image.width, top = image.height, right = -1, bottom = -1;
      // Los originales tienen márgenes amplios y píxeles casi transparentes.
      // El umbral solo localiza el dibujo; se conserva su transparencia al copiar.
      for (let y = 0; y < image.height; y++) {
        for (let x = 0; x < image.width; x++) {
          if (pixels[(y * image.width + x) * 4 + 3] <= 8) continue;
          left = Math.min(left, x); top = Math.min(top, y);
          right = Math.max(right, x); bottom = Math.max(bottom, y);
        }
      }
      if (right < left) throw new Error('El original no contiene una imagen visible.');
      left = Math.max(0, left - 2); top = Math.max(0, top - 2);
      right = Math.min(image.width - 1, right + 2); bottom = Math.min(image.height - 1, bottom + 2);
      const width = right - left + 1, height = bottom - top + 1;
      const canvas = document.createElement('canvas');
      canvas.width = 192; canvas.height = 154;
      const scale = Math.min(186 / width, 148 / height);
      const output = canvas.getContext('2d');
      output.imageSmoothingQuality = 'high';
      output.drawImage(sourceCanvas, left, top, width, height,
        (192 - width * scale) / 2, (154 - height * scale) / 2, width * scale, height * scale);
      const result = canvas.toDataURL('image/webp', 0.9);
      if (!result.startsWith('data:image/webp;base64,')) throw new Error('El navegador no admite WebP.');
      return result;
    }, source.toString('base64'));
    const optimized = Buffer.from(dataUrl.split(',')[1], 'base64');
    await writeFile(new URL(`../frontend/public/rangos/${name.toLowerCase()}.webp`, import.meta.url), optimized);
    originalBytes += source.length; optimizedBytes += optimized.length;
    console.log(`${name}: ${source.length} → ${optimized.length} bytes`);
  }
  console.log(`Total: ${originalBytes} → ${optimizedBytes} bytes (${(100 * (1 - optimizedBytes / originalBytes)).toFixed(1)} % menos).`);
} finally {
  await browser.close();
}
