import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { config } from '../../backend/src/config.js';
import { totp } from '../../backend/src/auth/totp.js';
import jsQR from 'jsqr';

const password = 'Prueba perfil segura 123 ñ';
async function readSetupQr(page) {
  const image = page.getByRole('img', { name: 'Código QR para añadir LeetBattle a tu aplicación de autenticación', exact: true });
  await expect(image).toBeVisible();
  await expect.poll(() => image.evaluate((node) => node.complete && node.naturalWidth)).toBe(320);
  const pixels = await image.evaluate((node) => {
    const canvas = document.createElement('canvas');
    canvas.width = node.naturalWidth; canvas.height = node.naturalHeight;
    const context = canvas.getContext('2d'); context.drawImage(node, 0, 0);
    return { data: Array.from(context.getImageData(0, 0, canvas.width, canvas.height).data), width: canvas.width, height: canvas.height };
  });
  const decoded = jsQR(new Uint8ClampedArray(pixels.data), pixels.width, pixels.height);
  expect(decoded).not.toBeNull();
  return new URL(decoded.data);
}
async function register(page) {
  const alias = `prf_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  const response = await page.request.post('/api/auth/register', { data: { alias, email: `${alias}@example.test`, password, confirmPassword: password } });
  expect(response.status()).toBe(201);
  return (await response.json()).user;
}
async function clean(user) {
  if (!user) return;
  const pool = new pg.Pool(config.database);
  try {
    await pool.query("DELETE FROM public.sesiones WHERE sess->>'userId' = $1 OR sess->'secondFactor'->>'userId' = $1", [user.id]);
    await pool.query('DELETE FROM public.envios WHERE usuario_id = $1', [user.id]);
    await pool.query('DELETE FROM public.usuarios WHERE id = $1', [user.id]);
  } finally { await pool.end(); }
}

test('perfil completo, preferencias persistentes aplicadas a la práctica y estadísticas privadas', async ({ page }) => {
  let user;
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  try {
    user = await register(page);
    await page.goto('/cuenta');
    await expect(page.getByRole('heading', { name: 'Mi perfil', exact: true })).toBeVisible();
    await page.getByLabel('Nombre (opcional)', { exact: true }).fill('Andoni');
    await page.getByLabel('Sobre ti (opcional)', { exact: true }).fill('Preparando mi siguiente reto de Java.');
    const alias = `${user.alias}_x`;
    await page.getByLabel('Alias', { exact: true }).fill(alias);
    await page.getByRole('button', { name: 'Guardar perfil', exact: true }).click();
    await expect(page.getByRole('status')).toHaveText('Perfil actualizado.');
    await expect(page.getByRole('heading', { name: alias, exact: true })).toBeVisible();
    await page.reload();
    await expect(page.getByLabel('Nombre (opcional)', { exact: true })).toHaveValue('Andoni');
    await expect(page.getByLabel('Sobre ti (opcional)', { exact: true })).toHaveValue('Preparando mi siguiente reto de Java.');
    await page.getByRole('navigation', { name: 'Secciones del perfil' }).getByRole('link', { name: 'Editor' }).click();
    const preview = page.getByRole('textbox', { name: 'Vista previa del editor Java' });
    await expect(preview).toBeVisible();
    await preview.fill('// El cambio conserva este texto');
    await page.getByLabel('Tamaño de letra', { exact: true }).fill('20');
    await page.getByRole('group', { name: 'Sangría', exact: true }).getByRole('button', { name: '2 espacios', exact: true }).click();
    await page.getByRole('button', { name: 'Editor a la izquierda', exact: true }).click();
    await page.getByLabel('Mostrar números de línea', { exact: true }).uncheck();
    await page.getByLabel('Abrir sugerencias al escribir', { exact: true }).uncheck();
    await page.getByLabel('Mostrar avisos de los envíos del rival', { exact: true }).uncheck();
    await expect(preview).toHaveText('// El cambio conserva este texto');
    await expect(page.locator('.cm-lineNumbers')).toHaveCount(0);
    expect(await page.locator('.cm-editor').evaluate((node) => getComputedStyle(node).fontSize)).toBe('20px');
    await page.getByRole('button', { name: 'Guardar preferencias', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Preferencias guardadas');
    await page.reload();
    await expect(page.getByLabel('Tamaño de letra', { exact: true })).toHaveValue('20');
    await expect(page.getByLabel('Mostrar avisos de los envíos del rival', { exact: true })).not.toBeChecked();
    const pool = new pg.Pool(config.database);
    let exercise;
    try { exercise = (await pool.query('SELECT id FROM public.ejercicios ORDER BY id LIMIT 1')).rows[0].id; }
    finally { await pool.end(); }
    await page.goto(`/ejercicios/${exercise}`);
    const editor = page.getByRole('textbox', { name: 'Código de la solución Java' });
    await expect(editor).toBeVisible();
    expect(await page.locator('.cm-editor').evaluate((node) => getComputedStyle(node).fontSize)).toBe('20px');
    await expect(page.locator('.cm-lineNumbers')).toHaveCount(0);
    await expect(page.locator('.practice-panel').first()).toHaveAttribute('data-panel', 'solution');
    await editor.fill('int numero = 1;');
    await editor.press('Control+Home'); await editor.press('Tab');
    await expect(editor.locator('.cm-line').first()).toHaveText(/^ {2}int numero = 1;$/);
    await page.goto('/cuenta?seccion=editor');
    await page.getByRole('button', { name: 'Restablecer valores', exact: true }).click();
    await page.getByRole('button', { name: 'Guardar preferencias', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Preferencias guardadas');
    await page.evaluate(() => localStorage.setItem('leetbattle:practica:paneles:invitado', JSON.stringify({ side: 'left', stacked: true, editorWidth: 60 })));
    await page.goto(`/ejercicios/${exercise}`);
    await expect(editor).toBeVisible();
    await expect(page.locator('.practice-panel').first()).toHaveAttribute('data-panel', 'statement');
    await expect(page.locator('#practice-panels')).toHaveAttribute('data-layout', 'columns');
    expect(await page.locator('.cm-editor').evaluate((node) => getComputedStyle(node).fontSize)).toBe('16px');
    await page.goto('/cuenta?seccion=estadisticas');
    await expect(page.getByRole('heading', { name: 'Estadísticas', exact: true })).toBeVisible();
    await expect(page.locator('.profile-empty')).toContainText('Sin envíos.');
    expect(errors).toEqual([]);
  } finally { await clean(user); }
});

test('cambiar de sección del perfil vuelve arriba y enfoca el contenido en escritorio y móvil', async ({ page }) => {
  let user;
  try {
    user = await register(page);
    for (const width of [1440, 375]) {
      await page.setViewportSize({ width, height: 700 });
      await page.goto('/cuenta?seccion=editor');
      await expect(page.getByRole('textbox', { name: 'Vista previa del editor Java' })).toBeVisible();
      await page.evaluate(() => {
        window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
        document.querySelector('nav[aria-label="Secciones del perfil"] a[href="/cuenta?seccion=seguridad"]').focus({ preventScroll: true });
      });
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
      await page.keyboard.press('Enter');
      await expect(page).toHaveURL(/seccion=seguridad$/);
      await expect(page.locator('#contenido')).toBeFocused();
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
      await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }));
      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
      await page.goBack();
      await expect(page).toHaveURL(/seccion=editor$/);
      await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
      await expect(page.locator('#contenido')).toBeFocused();
    }
    await page.goto('/cuenta');
    await page.getByRole('button', { name: 'Gestionar seguridad', exact: true }).click();
    await expect(page).toHaveURL(/seccion=seguridad$/);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
  } finally { await clean(user); }
});

test('editor visual: arrastrar, ajustar ancho, descartar cambios y guardar editor arriba para la práctica', async ({ page }) => {
  let user;
  try {
    user = await register(page);
    await page.setViewportSize({ width: 1440, height: 1100 });
    await page.goto('/cuenta?seccion=editor');
    const preview = page.getByRole('textbox', { name: 'Vista previa del editor Java' });
    await expect(preview).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Suma de dos números' })).toBeVisible();
    await preview.fill('int numero = 1;');
    const panels = page.locator('#practice-panels > [data-panel]');
    await page.getByRole('button', { name: 'Mover editor', exact: true }).click();
    await expect(panels.first()).toHaveAttribute('data-panel', 'solution');
    await expect(page.getByRole('button', { name: 'Editor a la izquierda', exact: true })).toHaveAttribute('aria-pressed', 'true');
    const separator = page.getByRole('separator', { name: 'Ancho de los paneles' });
    await separator.focus(); await separator.press('ArrowRight');
    expect(await page.getByLabel('Ancho del editor', { exact: true }).inputValue()).toBe('54.5');
    const bounds = await separator.boundingBox();
    await page.mouse.move(bounds.x + bounds.width / 2, bounds.y + 30);
    await page.mouse.down();
    await page.mouse.move(bounds.x + 55, bounds.y + 30, { steps: 6 });
    await page.mouse.up();
    expect(Number(await page.getByLabel('Ancho del editor', { exact: true }).inputValue())).toBeGreaterThan(54.5);
    await page.getByRole('button', { name: 'Mover editor', exact: true }).dragTo(page.locator('[data-panel="statement"] .workspace-panel-heading'));
    await expect(panels.first()).toHaveAttribute('data-panel', 'statement');
    await page.getByLabel('Tamaño de letra', { exact: true }).fill('20');
    await expect(preview).toHaveText('int numero = 1;');
    expect(await page.locator('.cm-editor').evaluate((node) => getComputedStyle(node).fontSize)).toBe('20px');
    const unsaved = (await (await page.request.get('/api/perfil')).json()).profile.editor;
    expect(unsaved.layout).toBe('right'); expect(unsaved.fontSize).toBe(16);
    expect(await page.evaluate(() => localStorage.getItem('leetbattle:practica:paneles:invitado'))).toBe(null);
    await page.getByRole('button', { name: 'Descartar cambios', exact: true }).click();
    await expect(page.getByLabel('Tamaño de letra', { exact: true })).toHaveValue('16');
    await expect(preview).toHaveText('int numero = 1;');
    await page.getByRole('button', { name: 'Aumentar tamaño de letra', exact: true }).click();
    await expect(page.getByLabel('Tamaño de letra', { exact: true })).toHaveValue('17');
    await page.getByRole('button', { name: 'Editor arriba', exact: true }).click();
    await expect(page.locator('#practice-panels')).toHaveAttribute('data-layout', 'stacked');
    await expect(panels.first()).toHaveAttribute('data-panel', 'solution');
    await expect(separator).not.toBeVisible();
    await page.getByRole('button', { name: 'Guardar preferencias', exact: true }).click();
    await expect(page.getByRole('status')).toContainText('Preferencias guardadas');
    await page.reload();
    await expect(page.getByRole('button', { name: 'Editor arriba', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(panels.first()).toHaveAttribute('data-panel', 'solution');
    const pool = new pg.Pool(config.database);
    let exercise;
    try { exercise = (await pool.query('SELECT id FROM public.ejercicios ORDER BY id LIMIT 1')).rows[0].id; }
    finally { await pool.end(); }
    await page.goto(`/ejercicios/${exercise}`);
    await expect(page.getByRole('textbox', { name: 'Código de la solución Java' })).toBeVisible();
    await expect(page.locator('#practice-panels')).toHaveAttribute('data-layout', 'stacked');
    await expect(panels.first()).toHaveAttribute('data-panel', 'solution');
    expect(await page.locator('.cm-editor').evaluate((node) => getComputedStyle(node).fontSize)).toBe('17px');
  } finally { await clean(user); }
});

test('cambio de contraseña y verificación en dos pasos funcionan desde la interfaz', async ({ page }) => {
  let user;
  try {
    user = await register(page);
    await page.goto('/cuenta?seccion=seguridad');
    const passwordSection = page.getByRole('region', { name: 'Cambiar contraseña', exact: true });
    const nextPassword = 'Nueva contraseña perfil 123';
    await passwordSection.getByLabel('Contraseña actual', { exact: true }).fill(password);
    await passwordSection.getByLabel('Nueva contraseña', { exact: true }).fill(nextPassword);
    await passwordSection.getByLabel('Repite la nueva contraseña', { exact: true }).fill(nextPassword);
    await passwordSection.getByRole('button', { name: 'Actualizar contraseña', exact: true }).click();
    await expect(passwordSection.getByRole('status')).toContainText('Contraseña actualizada');
    const twoFactor = page.getByRole('region', { name: 'Autenticación en dos pasos', exact: true });
    await twoFactor.getByLabel('Contraseña actual', { exact: true }).fill(nextPassword);
    await twoFactor.getByRole('button', { name: 'Configurar dos pasos', exact: true }).click();
    const uri = await readSetupQr(page);
    expect(uri.protocol).toBe('otpauth:'); expect(uri.hostname).toBe('totp');
    expect(decodeURIComponent(uri.pathname.slice(1))).toBe(`LeetBattle:${user.email}`);
    expect((await (await page.request.get('/api/perfil')).json()).profile.twoFactorEnabled).toBe(false);
    await page.getByText('¿No puedes escanear el QR? Introducir la clave manualmente', { exact: true }).click();
    await expect(page.locator('.profile-secret')).toBeVisible();
    const secret = uri.searchParams.get('secret');
    await expect(page.locator('.profile-secret')).toHaveText(secret);
    await page.getByLabel('Código de 6 dígitos', { exact: true }).fill(totp(secret));
    await page.getByRole('button', { name: 'Confirmar activación', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Guarda tus códigos de recuperación' })).toBeVisible();
    await expect(page.locator('.two-factor-qr')).toHaveCount(0);
    const recoveryCode = await page.locator('.profile-recovery-codes code').first().textContent();
    await page.getByRole('button', { name: 'Ya los he guardado', exact: true }).click();
    await page.getByRole('button', { name: 'Cerrar sesión', exact: true }).click();
    await page.getByLabel('Usuario / Correo electrónico', { exact: true }).fill(user.email);
    await page.getByLabel('Contraseña', { exact: true }).fill(nextPassword);
    await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Verificación en dos pasos', exact: true })).toBeVisible();
    await expect(page.getByLabel('Código de verificación o recuperación', { exact: true })).toHaveValue('');
    await expect(page.getByLabel('Código de verificación o recuperación', { exact: true })).toBeFocused();
    expect((await page.request.get('/api/auth/me')).status()).toBe(401);
    await page.getByLabel('Código de verificación o recuperación', { exact: true }).fill('incorrecto');
    await page.getByRole('button', { name: 'Verificar y entrar', exact: true }).click();
    await expect(page.getByRole('alert')).toContainText('Código incorrecto');
    await page.getByLabel('Código de verificación o recuperación', { exact: true }).fill(recoveryCode);
    await page.getByRole('button', { name: 'Verificar y entrar', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'Piensa. Programa. Compite.' })).toBeVisible();
    await page.goto('/cuenta?seccion=seguridad');
    await expect(page.locator('.profile-security-status')).toHaveText('Activada');
    await expect(page.getByText('Te quedan', { exact: false })).toContainText('7');
  } finally { await clean(user); }
});

test('QR de dos pasos adaptable en ambos temas, cancelación y configuración nueva', async ({ page }, testInfo) => {
  let user;
  try {
    user = await register(page);
    await page.goto('/cuenta?seccion=seguridad');
    await page.locator('#setup-password').fill(password);
    await page.getByRole('button', { name: 'Configurar dos pasos', exact: true }).click();
    const first = await readSetupQr(page);
    for (const theme of ['oscuro', 'claro']) {
      if (theme === 'claro') await page.getByRole('button', { name: 'Cambiar a tema claro' }).click();
      for (const width of [1440, 375]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        await expect(page.locator('.two-factor-qr img')).toBeVisible();
        await page.screenshot({ path: testInfo.outputPath(`dos-pasos-qr-${theme}-${width}.png`), fullPage: true });
      }
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    }
    await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(page.locator('.two-factor-qr')).toHaveCount(0);
    expect((await page.request.post('/api/perfil/2fa/enable', { data: { code: totp(first.searchParams.get('secret')) } })).status()).toBe(400);
    await page.locator('#setup-password').fill(password);
    await page.getByRole('button', { name: 'Configurar dos pasos', exact: true }).click();
    const second = await readSetupQr(page);
    expect(second.searchParams.get('secret')).not.toBe(first.searchParams.get('secret'));
    await page.getByRole('button', { name: 'Cancelar', exact: true }).click();
  } finally { await clean(user); }
});

test('perfil accesible en ambos temas, móvil y texto ampliado; fuentes y colores calculados', async ({ page }, testInfo) => {
  let user;
  try {
    user = await register(page);
    await page.goto('/cuenta');
    await expect(page.getByRole('heading', { name: 'Información personal' })).toBeVisible();
    for (const theme of ['oscuro', 'claro']) {
      if (theme === 'claro') await page.getByRole('button', { name: 'Cambiar a tema claro' }).click();
      for (const section of ['perfil', 'estadisticas', 'seguridad', 'editor']) {
        await page.goto(`/cuenta?seccion=${section}`);
        await expect(page.locator('.account-main > .profile-card').first()).toBeVisible();
        if (section === 'editor') await expect(page.getByRole('textbox', { name: 'Vista previa del editor Java' })).toBeVisible();
        for (const width of [1440, 375]) {
          await page.setViewportSize({ width, height: 900 });
          expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
          await page.screenshot({ path: testInfo.outputPath(`perfil-${section}-${theme}-${width}.png`), fullPage: true });
        }
        await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
      }
      await page.goto('/cuenta');
      await expect(page.getByLabel('Alias', { exact: true })).toBeVisible();
      await page.evaluate(() => document.fonts.ready);
      expect(await page.locator('h1').evaluate((node) => getComputedStyle(node).fontFamily)).toContain('Space Grotesk');
      expect(await page.getByLabel('Alias', { exact: true }).evaluate((node) => getComputedStyle(node).color)).toBe(theme === 'oscuro' ? 'rgb(248, 250, 252)' : 'rgb(15, 23, 42)');
      expect(await page.getByRole('button', { name: 'Guardar perfil' }).evaluate((node) => getComputedStyle(node).backgroundColor)).toBe('rgb(37, 99, 235)');
    }
  } finally { await clean(user); }
});

test('cambiar foto con vista previa, cancelar, guardar, recargar y eliminar; errores recuperables', async ({ page }, testInfo) => {
  let user;
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  try {
    user = await register(page);
    await page.goto('/cuenta');
    const photo = page.getByRole('group', { name: 'Foto de perfil', exact: true });
    const header = page.locator('.profile-trigger img');
    const file = photo.locator('input[type="file"]');
    await expect(photo.getByRole('button', { name: 'Cambiar foto', exact: true })).toBeVisible();
    await expect(header).toHaveAttribute('src', '/avatar-default.svg');
    // El botón abre el selector nativo también desde el teclado.
    const chooserPromise = page.waitForEvent('filechooser');
    await photo.getByRole('button', { name: 'Cambiar foto', exact: true }).focus();
    await page.keyboard.press('Enter');
    await (await chooserPromise).setFiles('frontend/public/logo-leetbattle.png');
    await expect(photo.getByRole('img', { name: 'Vista previa de tu nueva foto de perfil' })).toBeVisible();
    await expect(header).toHaveAttribute('src', '/avatar-default.svg');
    await photo.getByRole('button', { name: 'Cancelar', exact: true }).click();
    await expect(photo.getByRole('button', { name: 'Guardar foto', exact: true })).toHaveCount(0);
    await file.setInputFiles({ name: 'documento.txt', mimeType: 'text/plain', buffer: Buffer.from('Esto no es una foto') });
    await expect(photo.getByRole('alert')).toContainText('JPG, PNG o WebP');
    await file.setInputFiles({ name: 'demasiado-grande.png', mimeType: 'image/png', buffer: Buffer.alloc(2 * 1024 * 1024 + 1) });
    await expect(photo.getByRole('alert')).toContainText('hasta 2 MiB');
    await file.setInputFiles('frontend/public/logo-leetbattle.png');
    await page.route('**/api/perfil/avatar', (route) => route.request().method() === 'POST'
      ? route.fulfill({ status: 503, json: { message: 'No se ha podido guardar la foto. Inténtalo de nuevo.' } }) : route.continue());
    await photo.getByRole('button', { name: 'Guardar foto', exact: true }).click();
    await expect(photo.getByRole('alert')).toContainText('No se ha podido guardar la foto');
    await expect(photo.getByRole('img', { name: 'Vista previa de tu nueva foto de perfil' })).toBeVisible();
    await expect(header).toHaveAttribute('src', '/avatar-default.svg');
    await page.unroute('**/api/perfil/avatar');
    await photo.getByRole('button', { name: 'Guardar foto', exact: true }).click();
    await expect(photo.getByRole('status')).toHaveText('Foto de perfil actualizada.');
    await expect(header).toHaveAttribute('src', /^\/api\/perfil\/avatar\?v=/);
    const saved = await header.getAttribute('src');
    await expect.poll(() => header.evaluate((node) => node.complete && node.naturalWidth)).toBe(256);
    await expect(page.locator('.account-identity img')).toHaveAttribute('src', saved);
    await page.reload();
    await expect(header).toHaveAttribute('src', saved);
    await page.getByLabel('Nombre (opcional)', { exact: true }).fill('Mi nombre');
    await page.getByRole('button', { name: 'Guardar perfil', exact: true }).click();
    await expect(page.getByText('Perfil actualizado.', { exact: true })).toBeVisible();
    await expect(header).toHaveAttribute('src', saved);
    await file.setInputFiles('frontend/public/rangos/plata.webp');
    await photo.getByRole('button', { name: 'Guardar foto', exact: true }).click();
    await expect(photo.getByRole('status')).toHaveText('Foto de perfil actualizada.');
    await expect(header).not.toHaveAttribute('src', saved);
    const second = await header.getAttribute('src');
    await page.goto('/ejercicios');
    await expect(header).toHaveAttribute('src', second);
    await page.reload();
    await expect(header).toHaveAttribute('src', second);
    await page.goto('/cuenta');
    await page.setViewportSize({ width: 375, height: 900 });
    await expect(photo.getByRole('button', { name: 'Eliminar foto', exact: true })).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath('perfil-con-foto-movil.png'), fullPage: true });
    await photo.getByRole('button', { name: 'Eliminar foto', exact: true }).click();
    await expect(photo.getByRole('status')).toContainText('Foto eliminada');
    await expect(header).toHaveAttribute('src', '/avatar-default.svg');
    await page.reload();
    await expect(header).toHaveAttribute('src', '/avatar-default.svg');
    expect(errors).toEqual([]);
  } finally { await clean(user); }
});

test('progreso personal del perfil al catálogo, con filtros combinados y vista pública', async ({ page }) => {
  const pool = new pg.Pool(config.database);
  let user;
  try {
    user = await register(page);
    const { rows: [solved, attempted, untouched] } = await pool.query(
      "SELECT id, titulo FROM public.ejercicios WHERE dificultad = 'facil' ORDER BY id LIMIT 3");
    await pool.query(`INSERT INTO public.envios (usuario_id, ejercicio_id, codigo, lenguaje, veredicto)
      VALUES ($1, $2, 'solución de prueba', 'java', 'aceptado'),
             ($1, $3, 'solución de prueba', 'java', 'respuesta_incorrecta')`, [user.id, solved.id, attempted.id]);
    await page.goto('/cuenta?seccion=estadisticas');
    await expect(page.getByRole('link', { name: /Seguir practicando/ })).toHaveCount(0);
    await expect(page.getByRole('progressbar', { name: 'Ejercicios resueltos · Fácil' })).toHaveAttribute('value', '1');
    await page.getByRole('link', { name: 'Ver ejercicios por resolver · Fácil' }).click();
    await expect(page.getByLabel('Mi progreso')).toHaveValue('por_resolver');
    const row = exercise => page.getByRole('row').filter({ has: page.getByRole('button', { name: exercise.titulo, exact: true }) });
    await expect(row(attempted).getByText('Intentado', { exact: true })).toBeVisible();
    await expect(row(untouched).getByText('Sin intentar', { exact: true })).toBeVisible();
    await expect(row(solved)).toHaveCount(0);
    await page.getByLabel('Mi progreso').selectOption('resuelto');
    await expect(page).toHaveURL(/dificultad=facil&progreso=resuelto/);
    await page.reload();
    await expect(row(solved).getByText('Resuelto', { exact: true })).toBeVisible();
    await expect(row(attempted)).toHaveCount(0);

    await page.setViewportSize({ width: 375, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.request.post('/api/auth/logout', { data: {} });
    await page.reload();
    await expect(row(solved)).toBeVisible();
    await expect(row(attempted)).toBeVisible();
    await expect(page.getByLabel('Mi progreso')).toHaveCount(0);
    await expect(page.locator('.exercise-progress')).toHaveCount(0);
  } finally {
    await pool.end();
    await clean(user);
  }
});
