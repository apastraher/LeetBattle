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
      }
      await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      await expect(message).toBeVisible();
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
    await page.getByRole('button', { name: 'Eliminar amigo', exact: true }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await expect(page.getByRole('dialog').getByRole('button', { name: 'Cancelar' })).toBeFocused();
    await page.getByRole('dialog').getByRole('button', { name: 'Eliminar amigo' }).click();
    await expect(page.getByText('Aún no tienes amigos.')).toBeVisible();
    await expect(other.getByText('Aún no tienes amigos.')).toBeVisible({ timeout: 10000 });
    expect((await pool.query('SELECT count(*)::integer AS total FROM public.mensajes_amigos WHERE emisor_id = ANY($1::bigint[])', [users.map(user => user.id)])).rows[0].total).toBe(0);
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
