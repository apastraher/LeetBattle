import { test, expect } from '@playwright/test';

test('una sesión caducada permite volver a entrar sin perder el borrador', async ({ page }) => {
  const user = { id: '42', alias: 'sesion_prueba', email: 'sesion@example.test', puntuacion: 1000, avatarUrl: null };
  const code = 'public class Main { /* borrador conservado */ }';
  let expired = false;
  await page.addInitScript((draft) => localStorage.setItem('leetbattle:borrador:42:1:java', draft), code);
  await page.route((url) => url.pathname.startsWith('/api/'), async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === '/api/auth/login') { expired = false; return route.fulfill({ json: { user } }); }
    if (path === '/api/auth/me') return route.fulfill({ json: { user } });
    if (path === '/api/ejercicios/1') return route.fulfill({ json: { ejercicio: {
      id: '1', titulo: 'Ejercicio de prueba', dificultad: 'facil', enunciado: 'Resuelve el ejercicio.',
      descripcion_entrada: 'Sin entrada.', descripcion_salida: 'Sin salida.', ejemplos: [], evaluacion_habilitada: true,
    } } });
    if (expired) return route.fulfill({ status: 401, json: { message: 'La sesión ha caducado.' } });
    if (path === '/api/perfil') return route.fulfill({ json: { profile: { editor: {
      fontSize: 16, tabSize: 4, lineWrapping: true, autocomplete: true, lineNumbers: true, layout: 'right', editorWidth: 52.5,
    } } } });
    return route.fulfill({ json: { envios: [] } });
  });
  await page.goto('/ejercicios/1');
  await expect(page.getByRole('textbox', { name: 'Código de la solución Java' })).toContainText(code);
  expired = true;
  await page.getByRole('button', { name: 'Enviar solución' }).click();
  await expect(page).toHaveURL(/\/iniciar-sesion\?volver=/);
  await expect(page.getByRole('alert')).toContainText('La sesión ha caducado');
  expect(await page.evaluate(() => localStorage.getItem('leetbattle:borrador:42:1:java'))).toBe(code);
  await page.getByLabel('Usuario / Correo electrónico').fill(user.alias);
  await page.getByLabel('Contraseña', { exact: true }).fill('Prueba segura 123');
  await page.getByRole('button', { name: 'Iniciar sesión', exact: true }).click();
  await expect(page).toHaveURL(/\/ejercicios\/1$/);
  await expect(page.getByRole('textbox', { name: 'Código de la solución Java' })).toContainText(code);
  expired = true;
  await page.getByRole('button', { name: 'Menú de perfil' }).click();
  await page.getByRole('menuitem', { name: 'Perfil', exact: true }).click();
  await expect(page).toHaveURL(/\/iniciar-sesion$/);
  await expect(page.getByRole('heading', { name: 'Iniciar sesión', exact: true })).toBeVisible();
});
