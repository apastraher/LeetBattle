import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { config } from '../../backend/src/config.js';

test('solicitudes, chat entre dos cuentas, reintento, persistencia y eliminación', async ({ page, browser }, testInfo) => {
  test.setTimeout(60000);
  const second = await browser.newContext({ baseURL: 'http://127.0.0.1:5173' });
  const other = await second.newPage();
  const pool = new pg.Pool(config.database);
  const aliases = ['a', 'b'].map(suffix => `social_${randomUUID().replaceAll('-', '').slice(0, 9)}_${suffix}`);
  const users = [];
  try {
    for (const [index, target] of [page, other].entries()) {
      const response = await target.request.post('/api/auth/register', { data: { alias: aliases[index], email: aliases[index] + '@example.test', password: 'Prueba segura 123', confirmPassword: 'Prueba segura 123' } });
      expect(response.status()).toBe(201);
      users.push((await response.json()).user);
      await target.goto('/amigos');
      await expect(target.getByRole('heading', { name: 'Amigos', exact: true })).toBeVisible();
    }
    await page.getByRole('button', { name: 'Buscar', exact: true }).click();
    await page.getByRole('searchbox', { name: 'Buscar usuario' }).fill(aliases[1]);
    await expect(page.locator('.friend-row')).toContainText(aliases[1]);
    await page.getByRole('button', { name: 'Añadir', exact: true }).click();
    await expect(page.getByText('Solicitud enviada', { exact: true })).toBeVisible();
    await other.getByRole('button', { name: /Solicitudes/ }).click();
    await expect(other.locator('.friend-row')).toContainText(aliases[0]);
    await other.getByRole('button', { name: 'Aceptar', exact: true }).click();
    await expect(other.getByRole('status')).toContainText('Solicitud aceptada.');
    await other.getByRole('button', { name: /^Amigos/ }).click();
    await other.locator('.friend-chat-link').filter({ hasText: aliases[0] }).click();
    await expect(other.getByText('Sin mensajes', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: /^Amigos/ }).click();
    await page.locator('.friend-chat-link').filter({ hasText: aliases[1] }).click();
    await expect(page.getByText('Sin mensajes', { exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Opciones del chat' }).click();
    await expect(page.getByRole('menuitem', { name: 'Reportar chat' })).toBeDisabled();
    await page.keyboard.press('Escape');
    let interrupted = false;
    await page.route('**/api/amistades/*/mensajes', async route => {
      if (route.request().method() === 'POST' && !interrupted) {
        interrupted = true;
        const response = await route.fetch();
        expect(response.status()).toBe(201);
        await route.fulfill({ status: 503, json: { message: 'Envío interrumpido.' } });
      } else await route.continue();
    });
    const text = '<script>texto</script> Hola, ñ 🙂';
    const message = page.getByRole('textbox', { name: `Mensaje para ${aliases[1]}` });
    await message.fill(text);
    await page.getByRole('button', { name: 'Enviar', exact: true }).click();
    await expect(page.getByRole('alert')).toHaveText('Envío interrumpido.');
    await expect(message).toHaveValue(text);
    await page.setViewportSize({ width: 375, height: 900 });
    await page.getByRole('button', { name: 'Volver a amigos' }).click();
    await expect(page.locator('.friend-chat-link')).toBeFocused();
    await page.locator('.friend-chat-link').click();
    await expect(page.getByRole('heading', { name: aliases[1], exact: true })).toBeFocused();
    await expect(message).toHaveValue(text);
    await expect(page.locator('.chat-message')).toHaveCount(1);
    await page.getByRole('button', { name: 'Enviar', exact: true }).click();
    await expect(page.locator('.chat-message')).toHaveCount(1);
    await expect(other.locator('.chat-message')).toHaveCount(1);
    await expect(other.locator('.chat-message p')).toHaveText(text);
    await expect(message).toHaveValue('');
    await page.unroute('**/api/amistades/*/mensajes');
    await other.getByRole('textbox', { name: `Mensaje para ${aliases[0]}` }).fill('Respuesta\ncon salto');
    await other.getByRole('button', { name: 'Enviar', exact: true }).click();
    await expect(page.locator('.chat-message')).toHaveCount(2);
    await page.reload();
    await page.locator('.friend-chat-link').filter({ hasText: aliases[1] }).click();
    await expect(page.locator('.chat-message')).toHaveCount(2);

    await page.evaluate(() => document.fonts.ready);
    expect(await page.locator('h1').evaluate(node => getComputedStyle(node).fontFamily)).toContain('Space Grotesk');
    expect(await message.evaluate(node => getComputedStyle(node).fontFamily)).toContain('Inter');
    expect(await page.evaluate(() => ['Inter', 'Space Grotesk'].every(name => [...document.fonts].some(font => font.family === name && font.status === 'loaded')))).toBe(true);
    for (const theme of ['oscuro', 'claro']) {
      if (theme === 'claro') await page.getByRole('button', { name: 'Cambiar a tema claro' }).click();
      expect(await page.locator('h1').evaluate(node => getComputedStyle(node).color)).toBe(theme === 'oscuro' ? 'rgb(248, 250, 252)' : 'rgb(15, 23, 42)');
      expect(await message.evaluate(node => getComputedStyle(node).color)).toBe(theme === 'oscuro' ? 'rgb(248, 250, 252)' : 'rgb(15, 23, 42)');
      expect(await page.getByRole('button', { name: 'Enviar', exact: true }).evaluate(node => getComputedStyle(node).backgroundColor)).toBe('rgb(37, 99, 235)');
      for (const width of [1440, 768, 375]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await expect(message).toBeVisible();
        await page.screenshot({ path: testInfo.outputPath(`amigos-${theme}-${width}.png`), fullPage: true });
        const options = page.getByRole('button', { name: 'Opciones del chat' });
        await options.click();
        const menu = page.getByRole('menu', { name: 'Opciones del chat' });
        await expect(menu.getByRole('menuitem', { name: 'Cerrar chat' })).toBeFocused();
        expect(await menu.evaluate(node => { const rect = node.getBoundingClientRect(); return rect.left >= 0 && rect.right <= innerWidth; })).toBe(true);
        if (width === 375) {
          const header = await page.locator('.friend-chat-header').boundingBox();
          expect(header.height).toBeLessThan(90);
          const back = await page.getByRole('button', { name: 'Volver a amigos' }).boundingBox();
          const more = await options.boundingBox();
          expect(Math.abs(back.y - more.y)).toBeLessThan(1);
        }
        await page.screenshot({ path: testInfo.outputPath(`amigos-menu-${theme}-${width}.png`), fullPage: true });
        await page.keyboard.press('End');
        await expect(menu.getByRole('menuitem', { name: 'Eliminar amigo' })).toBeFocused();
        await page.keyboard.press('Escape');
        await expect(options).toBeFocused();
      }
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await expect(message).toBeVisible();
      await page.getByRole('button', { name: 'Opciones del chat' }).click();
      expect(await page.getByRole('menu', { name: 'Opciones del chat' }).evaluate(node => { const rect = node.getBoundingClientRect(); return rect.left >= 0 && rect.right <= innerWidth; })).toBe(true);
      await page.keyboard.press('Escape');
      await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    }
    await page.getByRole('button', { name: 'Volver a amigos' }).click();
    await expect(page.locator('.friend-chat-link')).toBeVisible();
    await other.getByRole('textbox', { name: `Mensaje para ${aliases[0]}` }).fill('Sin leer');
    await other.getByRole('button', { name: 'Enviar', exact: true }).click();
    await expect(page.getByLabel('1 mensaje sin leer')).toBeVisible({ timeout: 10000 });
    await page.locator('.friend-chat-link').click();
    await expect(page.locator('.chat-message')).toHaveCount(3);
    await expect.poll(async () => (await (await page.request.get('/api/amistades/resumen')).json()).mensajes).toBe(0);
    const options = page.getByRole('button', { name: 'Opciones del chat' });
    await options.click();
    await page.getByRole('menuitem', { name: 'Reportar chat' }).click();
    const reportDialog = page.getByRole('dialog', { name: 'Reportar chat' });
    await expect(reportDialog.getByLabel('Motivo', { exact: true })).toBeFocused();
    await reportDialog.getByLabel('Motivo', { exact: true }).selectOption('spam');
    await reportDialog.getByLabel('Detalles (opcional)').fill('Mensajes repetidos.');
    await page.route('**/api/amistades/*/reportar', route => route.fulfill({ status: 503, json: { message: 'No se ha podido guardar el reporte.' } }));
    await reportDialog.getByRole('button', { name: 'Enviar reporte' }).click();
    await expect(reportDialog.getByRole('alert')).toHaveText('No se ha podido guardar el reporte.');
    await expect(reportDialog.getByLabel('Detalles (opcional)')).toHaveValue('Mensajes repetidos.');
    await page.unroute('**/api/amistades/*/reportar');
    await reportDialog.getByRole('button', { name: 'Enviar reporte' }).click();
    await expect(reportDialog).not.toBeVisible();
    await expect(page.getByText('Reporte guardado.', { exact: true })).toBeVisible();
    await expect(options).toBeFocused();
    const { rows: [report] } = await pool.query('SELECT id, mensajes FROM public.reportes_chat WHERE denunciante_id = $1', [users[0].id]);
    expect(report.mensajes).toHaveLength(3);
    await options.click();
    await expect(page.getByRole('menuitem', { name: 'Chat reportado' })).toBeDisabled();
    await page.getByRole('menuitem', { name: 'Cerrar chat' }).click();
    await expect(page.locator('.friend-chat-link')).toBeFocused();
    await page.locator('.friend-chat-link').click();
    await options.click();
    await expect(page.getByRole('menuitem', { name: 'Chat reportado' })).toBeDisabled();
    await page.getByRole('menuitem', { name: 'Eliminar amigo', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(options).toBeFocused();
    await options.click();
    await page.getByRole('menuitem', { name: 'Eliminar amigo', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Eliminar amigo' }).click();
    await expect(page.getByText('Aún no tienes amigos.')).toBeVisible();
    await expect(other.getByText('Aún no tienes amigos.')).toBeVisible({ timeout: 10000 });
    expect((await pool.query('SELECT count(*)::integer AS total FROM public.mensajes_amigos WHERE emisor_id = ANY($1::bigint[])', [users.map(user => user.id)])).rows[0].total).toBe(0);
    expect((await pool.query('SELECT mensajes FROM public.reportes_chat WHERE id = $1', [report.id])).rows[0].mensajes).toHaveLength(3);
  } finally {
    await second.close();
    await pool.query(`DELETE FROM public.sesiones WHERE sess->>'userId' IN (SELECT id::text FROM public.usuarios WHERE alias = ANY($1::text[]))`, [aliases]);
    await pool.query('DELETE FROM public.usuarios WHERE alias = ANY($1::text[])', [aliases]);
    await pool.end();
  }
});

test('la pantalla de amigos requiere sesión y conserva el destino de acceso', async ({ page }) => {
  await page.goto('/amigos');
  await expect(page).toHaveURL(/\/iniciar-sesion\?volver=%2Famigos$/);
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
});

test('cabecera con alias largo, menú táctil y texto ampliado sin solapamientos', async ({ page }, testInfo) => {
  const friend = { id: '11', amistad_id: '7', estado: 'aceptada', alias: 'M'.repeat(24), puntuacion: 1000, sin_leer: 0 };
  await page.route('**/api/**', route => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/auth/me') return route.fulfill({ json: { user: { id: '10', alias: 'usuario', email: 'usuario@example.test', puntuacion: 1000 } } });
    if (path === '/api/amistades') return route.fulfill({ json: { amistades: [friend] } });
    if (path === '/api/amistades/resumen') return route.fulfill({ json: { solicitudes: 0, mensajes: 0 } });
    if (path === '/api/amistades/7/mensajes') return route.fulfill({ json: { mensajes: [], hayMas: false } });
    return route.continue();
  });
  await page.setViewportSize({ width: 375, height: 900 });
  await page.goto('/amigos');
  await page.locator('.friend-chat-link').click();
  const options = page.getByRole('button', { name: 'Opciones del chat' });
  for (const width of [320, 375, 425]) {
    await page.setViewportSize({ width, height: 900 });
    for (const size of ['100%', '200%']) {
      await page.evaluate(value => { document.documentElement.style.fontSize = value; }, size);
      const heading = await page.locator('.chat-identity h2').boundingBox();
      const controls = await options.boundingBox();
      expect(heading.width).toBeGreaterThan(40);
      expect(heading.y >= controls.y + controls.height || heading.x + heading.width <= controls.x).toBe(true);
      const composer = await page.locator('.chat-compose').boundingBox();
      const panel = await page.locator('.friend-chat').boundingBox();
      expect(composer.y + composer.height).toBeLessThanOrEqual(panel.y + panel.height + 1);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await options.click();
      await expect(page.getByRole('menuitem', { name: 'Cerrar chat' })).toBeFocused();
      await page.screenshot({ path: testInfo.outputPath(`chat-alias-${width}-${size}.png`), fullPage: true });
      await page.locator('.catalog-heading h1').click();
      await expect(page.getByRole('menu', { name: 'Opciones del chat' })).not.toBeVisible();
    }
  }
});
