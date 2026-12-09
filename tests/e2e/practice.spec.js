import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { config } from '../../backend/src/config.js';

let exercise;
let another;
test.beforeAll(async () => {
  const pool = new pg.Pool(config.database);
  try {
    exercise = (await pool.query("SELECT id FROM public.ejercicios WHERE fuente = 'aceptaelreto.com' AND id_en_fuente = '116'")).rows[0].id;
    another = (await pool.query("SELECT id FROM public.ejercicios WHERE evaluacion_habilitada AND id_en_fuente <> '116' ORDER BY id LIMIT 1")).rows[0].id;
  } finally { await pool.end(); }
});

test('entrada desde catálogo y reto, borrador persistente y evaluación disponible en otros ejercicios', async ({ page }) => {
  await page.goto('/ejercicios');
  await page.getByRole('button', { name: '¡Hola mundo!' }).click();
  await page.getByRole('link', { name: 'Resolver ejercicio' }).click();
  await expect(page).toHaveURL(`/ejercicios/${exercise}`);
  const editor = page.getByRole('textbox', { name: 'Código de la solución Java' });
  await expect(editor).toContainText('public class Main');
  await editor.fill('// Borrador ñ á é í ó ú 0 O o 1 l I { } [ ] ( ) < > !=');
  await page.reload();
  await expect(editor).toContainText('Borrador ñ');
  await editor.focus();
  await page.keyboard.press('Escape');
  await page.keyboard.press('Tab');
  await expect(page.locator('.editor-shortcuts summary')).toBeFocused();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Iniciar sesión para enviar' })).toBeFocused();
  await page.getByRole('link', { name: 'Iniciar sesión para enviar' }).click();
  await expect(page).toHaveURL(new RegExp(`/iniciar-sesion\\?volver=%2Fejercicios%2F${exercise}$`));
  await page.getByRole('link', { name: 'Regístrate', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/registro\\?volver=%2Fejercicios%2F${exercise}$`));
  await page.goto(`/ejercicios/${another}`);
  await expect(page.getByRole('textbox', { name: 'Código de la solución Java' })).toContainText('public class Main');
  await expect(page.getByText('2 s por prueba · 256 MiB · Código hasta 32 KiB')).toBeVisible();
  await page.goto('/');
  await page.getByRole('button', { name: 'Aceptar reto' }).click();
  await page.getByRole('link', { name: 'Resolver ejercicio' }).click();
  await expect(page).toHaveURL(`/ejercicios/${exercise}`);
  await expect(editor).toContainText('Borrador ñ');
});

test('práctica mantiene temas, fuentes y paneles adaptables con texto al 200 %', async ({ page }, testInfo) => {
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto(`/ejercicios/${exercise}`);
  const editor = page.getByRole('textbox', { name: 'Código de la solución Java' });
  await expect(editor).toBeVisible();
  await editor.fill('public class Main {\n    // ñ á é í ó ú 0 O o 1 l I { } [ ] ( ) < > !=\n}');
  await page.evaluate(() => document.fonts.ready);
  expect(await page.locator('h1').evaluate((node) => getComputedStyle(node).fontFamily)).toContain('Space Grotesk');
  expect(await editor.evaluate((node) => getComputedStyle(node).fontFamily)).toContain('JetBrains Mono');
  for (const theme of ['oscuro', 'claro']) {
    if (theme === 'claro') await page.getByRole('button', { name: 'Cambiar a tema claro' }).click();
    expect(await page.locator('.cm-editor').evaluate((node) => getComputedStyle(node).backgroundColor)).toBe(theme === 'oscuro' ? 'rgb(15, 23, 42)' : 'rgb(248, 250, 252)');
    for (const width of [1440, 1046, 768, 375]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await expect(editor).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath(`practica-${theme}-${width}.png`), fullPage: true });
    }
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.getByRole('link', { name: 'Iniciar sesión para enviar' })).toBeVisible();
    await page.screenshot({ path: testInfo.outputPath(`practica-${theme}-200.png`), fullPage: true });
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  }
  expect(errors).toEqual([]);
});

test('error de detalle permite reintentar sin perder la ruta', async ({ page }) => {
  await page.route(`**/api/ejercicios/${exercise}`, (route) => route.fulfill({ status: 503, json: { message: 'Enunciado no disponible.' } }));
  await page.goto(`/ejercicios/${exercise}`);
  await expect(page.getByRole('alert')).toHaveText('Enunciado no disponible.');
  await page.unroute(`**/api/ejercicios/${exercise}`);
  await page.getByRole('button', { name: 'Volver a intentar' }).click();
  await expect(page.getByRole('heading', { name: '¡Hola mundo!', exact: true })).toBeVisible();
  await page.goto('/ejercicios/9223372036854775807');
  await expect(page.getByRole('alert')).toHaveText('No se ha encontrado el ejercicio.');
});

test('sesión, envío real, corrección, recarga e historial persistente', async ({ page }) => {
  test.setTimeout(120_000);
  const alias = `pract_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
  const pool = new pg.Pool(config.database);
  const correct = 'import java.util.Scanner; public class Main { public static void main(String[] args) { int n = new Scanner(System.in).nextInt(); for(int i=0;i<n;i++) System.out.println("Hola mundo."); } }';
  try {
    await page.goto(`/ejercicios/${exercise}`);
    await page.getByRole('button', { name: 'Editor a la izquierda', exact: true }).click();
    await page.getByRole('link', { name: 'Iniciar sesión para enviar' }).click();
    await page.getByRole('link', { name: 'Regístrate', exact: true }).click();
    await page.getByLabel('Usuario', { exact: true }).fill(alias);
    await page.getByLabel('Correo electrónico', { exact: true }).fill(`${alias}@example.test`);
    await page.getByLabel('Contraseña', { exact: true }).fill('Prueba segura 123');
    await page.getByLabel('Repite la contraseña', { exact: true }).fill('Prueba segura 123');
    await page.getByRole('button', { name: 'Regístrate', exact: true }).click();
    await expect(page).toHaveURL(`/ejercicios/${exercise}`);
    // La cuenta recién creada aplica sus preferencias; el ajuste de invitado es independiente.
    await expect(page.getByRole('button', { name: 'Editor a la derecha', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Editor a la izquierda', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Editor a la izquierda', exact: true })).toHaveAttribute('aria-pressed', 'true');
    const editor = page.getByRole('textbox', { name: 'Código de la solución Java' });
    await editor.fill('public class Main { error }');
    await page.getByRole('button', { name: 'Enviar solución' }).click();
    await expect(page.locator('.submission-verdict')).toHaveText('◷En cola de evaluación');
    await page.reload();
    await expect(page.locator('.submission-verdict')).toContainText('Error de compilación', { timeout: 60_000 });
    await expect(page.getByRole('button', { name: 'Editor a la izquierda', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByText('Mensajes del compilador', { exact: true })).toBeVisible();
    await expect(editor).toContainText('public class Main { error }');
    await editor.fill(correct);
    await editor.press('Control+Enter');
    await expect(page.locator('.submission-verdict')).toContainText('Solución aceptada', { timeout: 60_000 });
    await expect(page.locator('.submissions-table tbody tr')).toHaveCount(2);
    await page.reload();
    await expect(editor).toContainText('new Scanner');
    await expect(page.locator('.submission-verdict')).toContainText('Solución aceptada');
    await expect(page.locator('.submissions-table tbody tr')).toHaveCount(2);
    const { rows } = await pool.query(`SELECT s.veredicto FROM public.envios s JOIN public.usuarios u ON u.id = s.usuario_id WHERE u.alias = $1 ORDER BY s.id`, [alias]);
    expect(rows.map((item) => item.veredicto)).toEqual(['error_compilacion', 'aceptado']);
  } finally {
    // Solo datos de esta cuenta temporal, tras finalizar sus evaluaciones.
    await pool.query('DELETE FROM public.envios WHERE usuario_id IN (SELECT id FROM public.usuarios WHERE alias = $1)', [alias]);
    await pool.query("DELETE FROM public.sesiones WHERE sess->>'userId' IN (SELECT id::text FROM public.usuarios WHERE alias = $1)", [alias]);
    await pool.query('DELETE FROM public.usuarios WHERE alias = $1', [alias]);
    await pool.end();
  }
});
