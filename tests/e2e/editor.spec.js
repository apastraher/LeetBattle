import { test, expect } from '@playwright/test';
import pg from 'pg';
import { config } from '../../backend/src/config.js';

let exercise;
test.beforeAll(async () => {
  const pool = new pg.Pool(config.database);
  try { exercise = (await pool.query("SELECT id FROM public.ejercicios WHERE fuente = 'aceptaelreto.com' AND id_en_fuente = '116'")).rows[0].id; }
  finally { await pool.end(); }
});

async function openEditor(page) {
  await page.goto(`/ejercicios/${exercise}`);
  const editor = page.getByRole('textbox', { name: 'Código de la solución Java' });
  await expect(editor).toBeVisible();
  return editor;
}

test('tabulación de líneas y bloques, atajos, deshacer y salida accesible del editor', async ({ page }) => {
  const editor = await openEditor(page);
  await editor.fill('int primero = 1;\nint segundo = 2;');
  await editor.press('Control+Home');
  await editor.press('Tab');
  await expect(editor.locator('.cm-line').first()).toHaveText(/^ {4}int primero = 1;$/);
  await expect(editor).toBeFocused();
  await editor.press('Shift+Tab');
  await expect(editor).toHaveText('int primero = 1;int segundo = 2;');
  await editor.press('Control+a');
  await editor.press('Tab');
  await expect(editor.locator('.cm-line').first()).toHaveText(/^ {4}int primero = 1;$/);
  await expect(editor.locator('.cm-line').nth(1)).toHaveText(/^ {4}int segundo = 2;$/);
  await editor.press('Shift+Tab');
  await editor.press('Control+/');
  await expect(editor).toContainText('// int primero');
  await expect(editor).toContainText('// int segundo');
  await editor.press('Control+z');
  await expect(editor).not.toContainText('//');
  await editor.press('Control+y');
  await expect(editor).toContainText('// int primero');
  await editor.press('Control+Shift+z');
  await editor.press('Control+f');
  await expect(page.getByPlaceholder('Buscar')).toBeVisible();
  await page.keyboard.press('Escape');
  await editor.press('Control+h');
  await expect(page.getByPlaceholder('Sustituir')).toBeFocused();
  await page.keyboard.press('Escape');
  await page.evaluate((id) => localStorage.removeItem(`leetbattle:borrador:invitado:${id}:java`), exercise);
  await editor.press('Control+s');
  await expect.poll(() => page.evaluate((id) => localStorage.getItem(`leetbattle:borrador:invitado:${id}:java`), exercise)).toContain('int primero');
  await editor.focus();
  await editor.press('Escape');
  await page.keyboard.press('Tab');
  await expect(page.locator('.editor-shortcuts summary')).toBeFocused();
});

test('plantillas sout y for, campos enlazados, sugerencias explícitas y nombres propios', async ({ page }) => {
  const editor = await openEditor(page);
  await editor.fill('');
  await editor.pressSequentially('sout');
  await expect(page.getByRole('option', { name: /^sout/ })).toBeVisible();
  await editor.press('Tab');
  await expect(editor).toHaveText('System.out.println();');
  await page.keyboard.insertText('"Hola"');
  await expect(editor).toHaveText('System.out.println("Hola");');
  await editor.fill('');
  await page.keyboard.insertText('sout');
  await page.keyboard.press('Tab');
  await expect(editor).toHaveText('System.out.println();');
  await editor.fill('');
  await editor.pressSequentially('for');
  await expect(page.getByRole('option', { name: /^forBucle/ })).toBeVisible();
  await editor.press('Enter');
  await expect(editor).toContainText('for (int i = 0; i < limite; i++)');
  await page.keyboard.insertText('j');
  await expect(editor).toContainText('for (int j = 0; j < limite; j++)');
  await editor.press('Tab');
  await page.keyboard.insertText('10');
  await expect(editor).toContainText('j < 10');
  await editor.press('Shift+Tab');
  await page.keyboard.insertText('indice');
  await expect(editor).toContainText('int indice = 0; indice < 10; indice++');
  await editor.press('Tab');
  await editor.press('Tab');
  await page.keyboard.insertText('sout');
  await editor.press('Control+Space');
  await expect(page.getByRole('option', { name: /^sout/ })).toBeVisible();
  await editor.press('Tab');
  await expect(editor).toContainText('    System.out.println();');
  await editor.fill('int miContador = 0;\nmiCon');
  await editor.press('Control+End');
  await editor.press('Control+Space');
  await expect(page.getByRole('option').filter({ has: page.getByText('miContador', { exact: true }) })).toBeVisible();
  await editor.press('Escape');
  await editor.fill('// sout');
  await editor.press('Control+Space');
  await expect(page.getByRole('listbox')).toHaveCount(0);
});

test('reorganiza, arrastra, redimensiona y conserva distribución, código e historial de deshacer', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1000 });
  const editor = await openEditor(page);
  await editor.fill('int valor = 1;');
  await editor.press('Tab');
  await page.getByRole('button', { name: 'Editor a la izquierda', exact: true }).click();
  const panels = page.locator('.practice-layout > [data-panel]');
  await expect(panels.first()).toHaveAttribute('data-panel', 'solution');
  await expect(editor).toHaveText('    int valor = 1;');
  await editor.press('Control+z');
  await expect(editor).toHaveText('int valor = 1;');
  const separator = page.getByRole('separator', { name: 'Ancho de los paneles' });
  const initialWidth = Number(await separator.getAttribute('aria-valuenow'));
  await separator.focus();
  await separator.press('ArrowRight');
  expect(Number(await separator.getAttribute('aria-valuenow'))).toBeGreaterThan(initialWidth);
  const bar = await separator.boundingBox();
  await page.mouse.move(bar.x + bar.width / 2, bar.y + 70);
  await page.mouse.down();
  await page.mouse.move(bar.x + 120, bar.y + 70, { steps: 10 });
  await page.mouse.up();
  expect(Number(await separator.getAttribute('aria-valuenow'))).toBeGreaterThan(initialWidth + 5);
  const editorWidth = await separator.getAttribute('aria-valuenow');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Editor a la izquierda', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(separator).toHaveAttribute('aria-valuenow', editorWidth);
  await expect(editor).toHaveText('int valor = 1;');
  await page.getByRole('button', { name: 'Mover editor', exact: true }).dragTo(page.locator('[data-panel="statement"] .workspace-panel-heading'));
  await expect(panels.first()).toHaveAttribute('data-panel', 'statement');
  await page.getByRole('button', { name: 'Paneles apilados', exact: true }).click();
  await expect(separator).not.toBeVisible();
  const statementBox = await page.locator('[data-panel="statement"]').boundingBox();
  const solutionBox = await page.locator('[data-panel="solution"]').boundingBox();
  expect(solutionBox.y).toBeGreaterThanOrEqual(statementBox.y + statementBox.height);
  await page.getByRole('button', { name: 'Mover editor', exact: true }).click();
  await expect(panels.first()).toHaveAttribute('data-panel', 'solution');
  await page.reload();
  await expect(page.getByRole('button', { name: 'Paneles apilados', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(panels.first()).toHaveAttribute('data-panel', 'solution');
  await page.getByRole('button', { name: 'Restablecer', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Editor a la derecha', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(editor).toHaveText('int valor = 1;');
});

test('selección con ratón visible en la línea activa, borrado y deshacer en ambos temas', async ({ page }, testInfo) => {
  const editor = await openEditor(page);
  for (const theme of ['oscuro', 'claro']) {
    if (theme === 'claro') await page.getByRole('button', { name: 'Cambiar a tema claro' }).click();
    await editor.fill('int numero = 12345;');
    await editor.press('Control+End');
    const box = await editor.locator('.cm-line').evaluate((line) => {
      const start = line.textContent.indexOf('numero');
      const walker = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
      const range = document.createRange();
      let offset = 0;
      let node;
      while ((node = walker.nextNode())) {
        if (start >= offset && start < offset + node.length) range.setStart(node, start - offset);
        if (start + 6 <= offset + node.length && start + 6 > offset) { range.setEnd(node, start + 6 - offset); break; }
        offset += node.length;
      }
      const rect = range.getBoundingClientRect();
      return { x: rect.x, y: rect.y, width: rect.width, height: rect.height };
    });
    // Se compara una franja dentro de la palabra, lejos del cursor y sin texto.
    const clip = { x: Math.ceil(box.x + 3), y: Math.floor(box.y), width: Math.floor(box.width - 6), height: 2 };
    const before = await page.screenshot({ clip });
    await page.mouse.move(box.x + .5, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width + .5, box.y + box.height / 2, { steps: 10 });
    await page.mouse.up();
    await expect.poll(() => page.evaluate(() => document.getSelection()?.toString())).toBe('numero');
    await expect(editor.locator('.cm-activeLine')).toBeVisible();
    await expect(page.locator('.cm-selectionBackground').first()).toBeVisible();
    const after = await page.screenshot({ clip });
    expect(before.equals(after), 'La selección debe cambiar visiblemente el fondo de la palabra.').toBe(false);
    await page.screenshot({ path: testInfo.outputPath(`seleccion-${theme}.png`), fullPage: true });
    await page.keyboard.press('Backspace');
    await expect(editor).toHaveText('int  = 12345;');
    await editor.press('Control+z');
    await expect(editor).toHaveText('int numero = 12345;');
  }
});

test('distribuciones y autocompletado adaptables en ambos temas y con texto ampliado', async ({ page }, testInfo) => {
  const editor = await openEditor(page);
  const errors = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const theme of ['oscuro', 'claro']) {
    if (theme === 'claro') await page.getByRole('button', { name: 'Cambiar a tema claro' }).click();
    for (const mode of ['Editor a la izquierda', 'Editor a la derecha', 'Paneles apilados']) {
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.getByRole('button', { name: mode, exact: true }).click();
      for (const width of [1440, 1046, 375]) {
        await page.setViewportSize({ width, height: 900 });
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
        await expect(editor).toBeVisible();
      }
    }
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: 'Editor a la izquierda', exact: true }).click();
    await page.setViewportSize({ width: 375, height: 900 });
    await page.locator('.editor-shortcuts summary').click();
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await editor.fill('');
    await editor.pressSequentially('sout');
    await expect(page.getByRole('option', { name: /^sout/ })).toBeVisible();
    const option = page.locator('.cm-tooltip-autocomplete');
    const popup = await option.boundingBox();
    expect(popup.x).toBeGreaterThanOrEqual(0);
    expect(popup.x + popup.width).toBeLessThanOrEqual(375);
    await page.screenshot({ path: testInfo.outputPath(`editor-${theme}-movil-200.png`), fullPage: true });
    await editor.press('Escape');
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    await page.locator('.editor-shortcuts summary').click();
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.screenshot({ path: testInfo.outputPath(`editor-${theme}-izquierda.png`), fullPage: true });
  }
  expect(errors).toEqual([]);
});
