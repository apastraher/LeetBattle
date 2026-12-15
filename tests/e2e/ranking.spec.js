import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { config } from '../../backend/src/config.js';
import { readFile } from 'node:fs/promises';

const fixturePrefix = `tabla_${randomUUID().replaceAll('-', '').slice(0, 9)}`;
const fixtureAliases = [`${fixturePrefix}_a`, `${fixturePrefix}_b`];
test.beforeAll(async () => {
  const pool = new pg.Pool(config.database);
  try {
    await pool.query(`INSERT INTO public.usuarios (alias, email, password_hash, puntuacion)
      VALUES ($1, $1 || '@example.test', 'fixture-sin-acceso', 5600),
             ($2, $2 || '@example.test', 'fixture-sin-acceso', 2350)`, fixtureAliases);
  } finally { await pool.end(); }
});
test.afterAll(async () => {
  const pool = new pg.Pool(config.database);
  try { await pool.query('DELETE FROM public.usuarios WHERE alias = ANY($1::text[])', [fixtureAliases]); }
  finally { await pool.end(); }
});

test('clasificación real, ordenación, rangos, búsqueda y filtros al recargar', async ({ page }) => {
  await page.goto('/clasificacion');
  await expect(page).toHaveTitle('Clasificación · LeetBattle');
  await expect(page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Clasificación' })).toHaveAttribute('aria-current', 'page');
  const rows = page.locator('.ranking-table tbody tr');
  await expect(rows.first()).toBeVisible();
  const points = await rows.locator('.ranking-points').allTextContents();
  const values = points.map((value) => Number(value.replaceAll('.', '')));
  expect(values).toEqual([...values].sort((a, b) => b - a));
  await page.getByLabel('Ordenar por').selectOption('puntos:asc');
  await expect(page.locator('th[aria-sort="ascending"]')).toHaveText('Puntos↑');
  await page.getByRole('searchbox').fill(fixtureAliases[0]);
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('Diamante');
  await page.reload();
  await expect(page.getByRole('searchbox')).toHaveValue(fixtureAliases[0]);
  await expect(page.getByLabel('Ordenar por')).toHaveValue('puntos:asc');
  await page.getByRole('radio', { name: 'Plata' }).click();
  await expect(page.getByRole('radio', { name: 'Plata' })).toBeChecked();
  await expect(page.getByRole('heading', { name: 'No hay coincidencias' })).toBeVisible();
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(rows.first()).toBeVisible();
  await page.getByRole('button', { name: 'Amigos', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Amigos', exact: true })).toBeVisible();
  await expect(page.getByText('Inicia sesión para consultar tus amigos.')).toBeVisible();
  await page.getByRole('button', { name: 'Mi rango', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Mi rango', exact: true })).toBeVisible();
});

test('clasificación adaptable, ambos temas, fuentes y teclado', async ({ page }, testInfo) => {
  await page.goto('/clasificacion');
  await expect(page.locator('.ranking-table tbody tr').first()).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('radio', { name: 'Todos los rangos' })).toBeFocused();
  await page.evaluate(() => document.fonts.ready);
  expect(await page.locator('h1').evaluate((node) => getComputedStyle(node).fontFamily)).toContain('Space Grotesk');
  expect(await page.getByRole('searchbox').evaluate((node) => getComputedStyle(node).fontFamily)).toContain('Inter');
  expect(await page.evaluate(() => ['Inter', 'Space Grotesk'].every((name) => [...document.fonts].some((font) => font.family === name && font.status === 'loaded')))).toBe(true);
  for (const theme of ['oscuro', 'claro']) {
    if (theme === 'claro') await page.getByRole('button', { name: 'Cambiar a tema claro' }).click();
    expect(await page.locator('h1').evaluate((node) => getComputedStyle(node).color)).toBe(theme === 'oscuro' ? 'rgb(248, 250, 252)' : 'rgb(15, 23, 42)');
    for (const width of [1440, 1046, 768, 375]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await expect(page.getByRole('searchbox')).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath(`clasificacion-${theme}-${width}.png`), fullPage: true });
    }
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.getByLabel('Ordenar por')).toBeVisible();
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  }
});

test('posición personal, progreso y filtro de mi rango', async ({ page }) => {
  const alias = 'rango_' + randomUUID().replaceAll('-', '').slice(0, 9);
  const pool = new pg.Pool(config.database);
  const password = 'Prueba segura 123';
  try {
    expect((await page.request.post('/api/auth/register', { data: { alias, email: alias + '@example.test', password, confirmPassword: password } })).status()).toBe(201);
    await pool.query('UPDATE public.usuarios SET puntuacion = 3100 WHERE alias = $1', [alias]);
    await page.goto('/clasificacion?ambito=mi-rango');
    await expect(page.getByRole('region', { name: 'Tu clasificación global' })).toContainText('Oro');
    await expect(page.getByRole('progressbar')).toHaveAttribute('value', '5');
    await expect(page.locator('.ranking-self')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Gestionar amigos' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Amigos', exact: true }).click();
    await expect(page.getByRole('link', { name: 'Gestionar amigos' })).toBeVisible();
    await expect(page.locator('.ranking-self')).toHaveCount(1);
    await expect(page.getByRole('button', { name: 'Enviar solicitud' })).toHaveCount(0);
  } finally {
    await pool.query(`DELETE FROM public.sesiones WHERE sess->>'userId' IN (SELECT id::text FROM public.usuarios WHERE alias = $1)`, [alias]);
    await pool.query('DELETE FROM public.usuarios WHERE alias = $1', [alias]);
    await pool.end();
  }
});

test('error de clasificación con reintento y carga vacía', async ({ page }) => {
  await page.route('**/api/clasificacion?**', (route) => route.fulfill({ status: 503, json: { message: 'Clasificación no disponible.' } }));
  await page.goto(`/clasificacion?q=${fixtureAliases[0]}`);
  await expect(page.getByRole('alert')).toHaveText('Clasificación no disponible.');
  await page.unroute('**/api/clasificacion?**');
  await page.getByRole('button', { name: 'Volver a intentar' }).click();
  await expect(page.locator('.ranking-table tbody tr')).toHaveCount(1);
  await page.route('**/api/clasificacion?**', (route) => route.fulfill({ json: { usuarios: [], rangos: [], total: 0, yo: null, pagina: 1, paginas: 0 } }));
  await page.goto('/clasificacion');
  await expect(page.getByRole('heading', { name: 'Todavía no hay jugadores' })).toBeVisible();
});

test('fotos de jugadores visibles sin sesión, sustitución, eliminación y avatar de reserva', async ({ page }) => {
  const pool = new pg.Pool(config.database);
  try {
    const photo = await readFile(new URL('../../frontend/public/rangos/plata.webp', import.meta.url));
    const version = randomUUID();
    await pool.query('UPDATE public.usuarios SET foto_perfil = $2, foto_version = $3 WHERE alias = $1', [fixtureAliases[0], photo, version]);
    await page.goto(`/clasificacion?q=${fixtureAliases[0]}`);
    const avatar = page.locator('.ranking-player img');
    await expect(avatar).toHaveAttribute('src', new RegExp(`/api/clasificacion/\\d+/avatar\\?v=${version}$`));
    await expect.poll(() => avatar.evaluate((node) => node.complete && node.naturalWidth)).toBe(192);
    expect((await page.request.get('/api/auth/me')).status()).toBe(401);
    await page.reload();
    await expect(avatar).toHaveAttribute('src', new RegExp(`v=${version}$`));
    await page.route('**/api/clasificacion/*/avatar?**', (route) => route.fulfill({ status: 404 }));
    await page.reload();
    await expect(avatar).toHaveAttribute('src', '/avatar-default.svg');
    await page.unroute('**/api/clasificacion/*/avatar?**');
    const nextVersion = randomUUID();
    await pool.query('UPDATE public.usuarios SET foto_version = $2 WHERE alias = $1', [fixtureAliases[0], nextVersion]);
    await page.reload();
    await expect(avatar).toHaveAttribute('src', new RegExp(`v=${nextVersion}$`));
    await expect.poll(() => avatar.evaluate((node) => node.complete && node.naturalWidth)).toBe(192);
    await pool.query('UPDATE public.usuarios SET foto_perfil = NULL, foto_version = NULL WHERE alias = $1', [fixtureAliases[0]]);
    await page.reload();
    await expect(page.locator('.ranking-table tbody tr')).toHaveCount(1);
    await expect(avatar).toHaveCount(0);
    await expect(page.locator('.ranking-avatar')).toHaveText(fixtureAliases[0].slice(0, 2).toLocaleUpperCase('es'));
  } finally { await pool.end(); }
});
