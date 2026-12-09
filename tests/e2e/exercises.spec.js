import { test, expect } from '@playwright/test';

test('catálogo real, filtros persistentes, búsqueda sin tildes y ejemplos de cada ejercicio', async ({ page }) => {
  await page.goto('/ejercicios');
  await expect(page).toHaveTitle('Ejercicios · LeetBattle');
  await expect(page.getByRole('navigation').getByRole('link', { name: 'Ejercicios' })).toHaveAttribute('aria-current', 'page');
  const rows = page.locator('.catalog-table tbody tr');
  await expect(rows).toHaveCount(9);
  await expect(page.getByRole('status')).toHaveText('9 de 9 ejercicios');
  await page.getByRole('radio', { name: 'Difícil' }).check();
  await expect(rows).toHaveCount(2);
  await expect(page.getByRole('button', { name: 'Móviles' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Semáforos sin parar' })).toBeVisible();
  await page.getByRole('searchbox', { name: 'Buscar ejercicios' }).fill('moviles');
  await expect(rows).toHaveCount(1);
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Difícil' })).toBeChecked();
  await expect(page.getByRole('searchbox')).toHaveValue('moviles');
  await expect(rows).toHaveCount(1);
  await page.getByRole('searchbox').fill('no-existe');
  await expect(page.getByRole('heading', { name: 'No hay coincidencias' })).toBeVisible();
  await page.getByRole('button', { name: 'Limpiar filtros' }).click();
  await expect(rows).toHaveCount(9);
  for (const trigger of await rows.getByRole('button').all()) {
    await trigger.click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.getByRole('heading', { name: 'Entrada', exact: true })).toBeVisible();
    await expect(dialog.getByRole('heading', { name: 'Salida', exact: true })).toBeVisible();
    await expect(dialog.locator('.exercise-text')).toHaveCount(3);
    await expect(dialog.locator('.exercise-text code').first()).toBeVisible();
    await expect(dialog.locator('pre').first()).not.toBeEmpty();
    await expect(dialog.locator('pre').last()).not.toBeEmpty();
    await expect(dialog.locator('.exercise-credit')).toContainText('¡Acepta el reto!');
    await expect(dialog.getByRole('link', { name: 'Resolver ejercicio' })).toHaveAttribute('href', /\/ejercicios\/\d+$/);
    await page.keyboard.press('Escape');
    await expect(dialog).not.toBeVisible();
    await expect(trigger).toBeFocused();
  }
  const id = await rows.first().locator('td').first().textContent();
  await page.getByRole('searchbox').fill(id);
  await expect(rows).toHaveCount(1);
});

test('el saludo distingue la salida vacía y muestra variables y literales con su formato', async ({ page }) => {
  await page.goto('/ejercicios');
  await page.getByRole('button', { name: '¡Hola mundo!' }).click();
  const dialog = page.getByRole('dialog');
  const sections = dialog.locator('.exercise-text');
  await expect(sections).toHaveCount(3);
  await expect(sections.nth(1)).toHaveText('La entrada contiene un único entero n que indica cuántos saludos hay que escribir. Su valor está entre 0 y 5, ambos incluidos.');
  await expect(sections.nth(1).locator('em').first()).toHaveText('n');
  await expect(sections.nth(2).locator('code')).toHaveText('Hola mundo.');
  await expect(sections.nth(2)).toContainText('Si n vale 0, no escribas ninguna línea.');
  await expect(sections.nth(1)).not.toContainText('*');
  await expect(sections.nth(2)).not.toContainText('`');
});

test('catálogo adaptable, ambos temas, fuentes y teclado', async ({ page }, testInfo) => {
  await page.goto('/ejercicios');
  await expect(page.locator('.catalog-table tbody tr')).toHaveCount(9);
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Saltar al contenido' })).toBeFocused();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Tab');
  await expect(page.getByRole('radio', { name: 'Todas' })).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.getByRole('radio', { name: 'Fácil' })).toBeChecked();
  await expect(page.locator('.catalog-table tbody tr')).toHaveCount(3);
  await page.getByRole('radio', { name: 'Todas' }).click();
  await expect(page.getByRole('radio', { name: 'Todas' })).toBeChecked();
  await expect(page.locator('.catalog-table tbody tr')).toHaveCount(9);
  await page.getByRole('searchbox').focus();
  await page.evaluate(() => document.fonts.ready);
  expect(await page.locator('h1').evaluate((node) => getComputedStyle(node).fontFamily)).toContain('Space Grotesk');
  expect(await page.getByRole('searchbox').evaluate((node) => getComputedStyle(node).fontFamily)).toContain('Inter');
  for (const theme of ['oscuro', 'claro']) {
    if (theme === 'claro') await page.getByRole('button', { name: 'Cambiar a tema claro' }).click();
    expect(await page.locator('h1').evaluate((node) => getComputedStyle(node).color))
      .toBe(theme === 'oscuro' ? 'rgb(248, 250, 252)' : 'rgb(15, 23, 42)');
    for (const width of [1440, 1046, 768, 375]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
      await expect(page.getByRole('searchbox')).toBeVisible();
      await page.screenshot({ path: testInfo.outputPath(`ejercicios-${theme}-${width}.png`), fullPage: true });
    }
    await page.evaluate(() => { document.documentElement.style.fontSize = '200%'; });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.getByRole('button', { name: '¡Hola mundo!' }).click();
    await expect(page.getByRole('dialog').getByRole('heading', { name: 'Entrada', exact: true })).toBeVisible();
    await page.evaluate(() => document.fonts.ready);
    expect(await page.getByRole('dialog').locator('pre').first().evaluate((node) => getComputedStyle(node).fontFamily)).toContain('JetBrains Mono');
    expect(await page.evaluate(() => ['Inter', 'Space Grotesk', 'JetBrains Mono'].every((name) => [...document.fonts].some((font) => font.family === name && font.status === 'loaded')))).toBe(true);
    expect(await page.getByRole('dialog').evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`ejercicio-${theme}-200.png`), fullPage: true });
    await page.keyboard.press('Escape');
    await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
  }
});

test('errores y reintentos del catálogo y del detalle sin perder los filtros', async ({ page }) => {
  await page.route('**/api/ejercicios', (route) => route.fulfill({ status: 503, json: { message: 'Catálogo no disponible.' } }));
  await page.goto('/ejercicios?dificultad=facil');
  await expect(page.getByRole('alert')).toHaveText('Catálogo no disponible.');
  await page.unroute('**/api/ejercicios');
  await page.getByRole('button', { name: 'Volver a intentar' }).click();
  await expect(page.getByRole('radio', { name: 'Fácil' })).toBeChecked();
  const trigger = page.getByRole('button', { name: '¡Hola mundo!' });
  await page.route(/\/api\/ejercicios\/\d+$/, (route) => route.fulfill({ status: 503, json: { message: 'Enunciado no disponible.' } }));
  await trigger.click();
  await expect(page.getByRole('dialog').getByRole('alert')).toHaveText('Enunciado no disponible.');
  await page.unroute(/\/api\/ejercicios\/\d+$/);
  await page.getByRole('dialog').getByRole('button', { name: 'Volver a intentar' }).click();
  await expect(page.getByRole('dialog').getByRole('heading', { name: 'Entrada', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Cerrar ejercicio' }).click();
  await expect(trigger).toBeFocused();
});

test('catálogo vacío y estado de carga accesibles', async ({ page }) => {
  await page.route('**/api/ejercicios', async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.fulfill({ json: { ejercicios: [] } });
  });
  await page.goto('/ejercicios');
  await expect(page.getByRole('status')).toHaveText('Cargando ejercicios…');
  await expect(page.getByRole('heading', { name: 'Todavía no hay ejercicios' })).toBeVisible();
  await expect(page.getByRole('table')).toHaveCount(0);
});
