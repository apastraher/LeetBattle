import { test, expect } from '@playwright/test';

test('ayuda pública: navegación, primeros pasos, preguntas y enlaces directos desde los resultados', async ({ page }) => {
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Ayuda', exact: true }).click();
  await expect(page).toHaveURL('/ayuda');
  await expect(page).toHaveTitle('Ayuda · LeetBattle');
  await expect(page.getByRole('heading', { name: 'Ayuda', exact: true })).toBeVisible();
  await page.getByText('¿Cómo es la estructura de un programa?', { exact: true }).click();
  await expect(page.getByRole('region', { name: 'Tu primer envío' }).locator('pre')).toContainText('public class Main');
  const index = page.getByRole('navigation', { name: 'En esta página' });
  await index.getByRole('link', { name: 'Resultados del juez' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL('/ayuda#resultados');
  await expect(page.locator('#resultados')).toBeFocused();
  await expect(page.locator('.help-verdicts dt')).toHaveCount(8);
  await expect(page.locator('.help-verdicts')).toContainText('No significa que tu solución sea incorrecta');
  await page.goto('/ayuda#duelos');
  const heading = page.getByRole('heading', { name: 'Duelos y puntos', exact: true });
  await expect(heading).toBeInViewport();
  await page.getByText('¿Qué ocurre si pierdo la conexión?', { exact: true }).click();
  await expect(page.locator('#duelos')).toContainText('60 segundos para volver');
  await page.getByText('¿Cuántos puntos gano o pierdo?', { exact: true }).click();
  await page.locator('#duelos').getByRole('link', { name: 'clasificación', exact: true }).click();
  await expect(page).toHaveURL('/clasificacion');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Ayuda y preguntas frecuentes' }).click();
  await expect(page).toHaveURL('/ayuda');
  await page.getByRole('link', { name: 'Elegir un ejercicio' }).click();
  await expect(page).toHaveURL('/ejercicios');
  // El acceso desde el editor abre directamente la explicación del juez.
  const response = await page.request.get('/api/ejercicios');
  const data = await response.json();
  await page.goto(`/ejercicios/${data.ejercicios[0].id}`);
  await expect(page.getByRole('textbox', { name: 'Código de la solución Java' })).toBeVisible();
  await page.getByRole('link', { name: 'Entender los resultados', exact: true }).click();
  await expect(page).toHaveURL('/ayuda#resultados');
  await expect(page.getByRole('heading', { name: 'Resultados del juez', exact: true })).toBeInViewport();
  expect(errors).toEqual([]);
});

test('ayuda adaptable, fuentes, temas, preguntas con teclado y texto al 200 %', async ({ page }, info) => {
  await page.goto('/ayuda');
  await page.getByText('¿Cómo es la estructura de un programa?', { exact: true }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('region', { name: 'Tu primer envío' }).locator('pre')).toBeVisible();
  for (const theme of ['oscuro', 'claro']) {
    if (theme === 'claro') await page.getByRole('button', { name: 'Cambiar a tema claro' }).click();
    await page.evaluate(() => document.fonts.ready);
    expect(await page.locator('h1').evaluate(node => getComputedStyle(node).fontFamily)).toContain('Space Grotesk');
    expect(await page.locator('body').evaluate(node => getComputedStyle(node).fontFamily)).toContain('Inter');
    const color = theme === 'oscuro' ? 'rgb(248, 250, 252)' : 'rgb(15, 23, 42)';
    expect(await page.locator('h1').evaluate(node => getComputedStyle(node).color)).toBe(color);
    expect(await page.getByRole('link', { name: 'Elegir un ejercicio' }).evaluate(node => getComputedStyle(node).backgroundColor)).toBe('rgb(37, 99, 235)');
    for (const width of [1440, 375]) {
      await page.setViewportSize({ width, height: 900 });
      for (const scale of ['100%', '200%']) {
        await page.evaluate(value => { document.documentElement.style.fontSize = value; }, scale);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
        await page.screenshot({ path: info.outputPath(`ayuda-${theme}-${width}-${scale}.png`), fullPage: true });
      }
      await page.evaluate(() => { document.documentElement.style.fontSize = ''; });
    }
  }
  await page.getByRole('button', { name: 'Abrir menú de navegación' }).click();
  await expect(page.getByRole('navigation', { name: 'Navegación principal' }).getByRole('link', { name: 'Ayuda', exact: true })).toHaveAttribute('aria-current', 'page');
});
