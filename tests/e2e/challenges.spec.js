import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { config } from '../../backend/src/config.js';

test('reto desde el chat, historial, práctica y revancha entre dos cuentas', async ({ browser, page, baseURL }, info) => {
  test.setTimeout(60000);
  const mobile = await browser.newContext({ baseURL, viewport: { width: 375, height: 900 } });
  const guest = await mobile.newPage();
  const pool = new pg.Pool(config.database);
  const ids = [];
  try {
    for (const target of [page, guest]) {
      const alias = 'reto_' + randomUUID().replaceAll('-', '').slice(0, 10);
      const response = await target.request.post('/api/auth/register', { data: { alias, email: alias + '@example.test',
        password: 'Prueba segura 123', confirmPassword: 'Prueba segura 123' } });
      expect(response.status()).toBe(201);
      ids.push((await response.json()).user.id);
    }
    const response = await page.request.post('/api/amistades', { data: { usuarioId: ids[1] } });
    await guest.request.post(`/api/amistades/${(await response.json()).amistadId}/aceptar`, { data: {} });
    for (const target of [page, guest]) {
      await target.goto('/amigos');
      await target.locator('.friend-chat-link').click();
    }
    await page.getByRole('button', { name: 'Opciones del chat' }).click();
    await page.getByRole('menuitem', { name: 'Retar a duelo' }).click();
    await page.getByLabel('Dificultad').selectOption('media');
    await page.getByRole('button', { name: 'Enviar reto' }).click();
    await expect(page.getByRole('button', { name: 'Cancelar reto' })).toBeVisible();
    await expect(guest.locator('.duel-invite')).toContainText('Media');
    await expect(guest.getByRole('timer')).toContainText('Caduca en');
    expect(await guest.locator('.chat-messages').evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
    await guest.screenshot({ path: info.outputPath('reto-movil.png') });
    await guest.getByRole('button', { name: 'Aceptar duelo' }).click();
    for (const target of [guest, page]) await expect(target.locator('.duel-presentation')).toBeVisible({ timeout: 9000 });
    expect(page.url()).toEqual(guest.url());
    const code = page.url().split('/').at(-1);
    const end = await guest.request.post(`/api/duelos/${code}/abandonar`, { data: {} });
    expect(end.status()).toBe(200);
    const exercise = (await end.json()).duelo.ejercicio_id;
    await expect(page.getByRole('dialog', { name: 'Has ganado el duelo' })).toBeVisible();
    for (const target of [page, guest]) {
      const dialog = target.getByRole('dialog');
      await expect(dialog.getByRole('button', { name: 'Revancha' })).toBeVisible();
      const buttons = await dialog.getByRole('button').evaluateAll(nodes => nodes.map(node => node.getBoundingClientRect().width));
      expect(buttons[0]).toBeCloseTo(buttons[1], 0);
      expect(await dialog.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
      await dialog.screenshot({ path: info.outputPath(target === page ? 'victoria.png' : 'derrota.png') });
    }
    await guest.getByRole('dialog').getByRole('link', { name: 'Practicar ejercicio' }).click();
    await expect(guest).toHaveURL(baseURL + '/ejercicios/' + exercise);
    await guest.goto('/duelos');
    await page.getByRole('dialog').getByRole('link', { name: 'Volver a duelos' }).click();
    for (const target of [page, guest]) {
      const history = target.getByRole('region', { name: 'Historial de duelos' });
      await expect(history.locator('tbody')).toContainText(target === page ? 'Victoria' : 'Derrota');
      await expect(history.locator('tbody')).toContainText('Sin puntos');
      await expect(history.locator('tbody')).toContainText('Media');
      await history.getByLabel('Modalidad').selectOption('clasificatoria');
      await expect(history.getByText('No hay duelos con estos filtros.')).toBeVisible();
      await history.getByLabel('Modalidad').selectOption('casual');
      await history.getByRole('combobox', { name: 'Resultado' }).selectOption(target === page ? 'victoria' : 'derrota');
      await expect(history.getByRole('link', { name: /Ver resumen/ })).toBeVisible();
      if (target === guest) await target.getByRole('button', { name: 'Cambiar a tema claro' }).click();
      await history.screenshot({ path: info.outputPath(target === page ? 'historial.png' : 'historial-movil.png') });
      expect(await history.evaluate(node => node.scrollWidth <= node.clientWidth)).toBe(true);
    }
    await page.getByRole('link', { name: /Ver resumen/ }).click();
    await page.getByRole('button', { name: 'Revancha', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Cancelar revancha' })).toBeVisible();
    await expect(guest.getByRole('button', { name: 'Aceptar revancha' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancelar revancha' }).click();
    await expect(guest.getByText(/ha cancelado la revancha/)).toBeVisible();
    await page.getByRole('button', { name: 'Revancha', exact: true }).click();
    await guest.getByRole('button', { name: 'Aceptar revancha' }).click();
    for (const target of [guest, page]) await expect(target.locator('.duel-presentation')).toBeVisible({ timeout: 9000 });
    expect(page.url()).toEqual(guest.url());
    expect(page.url()).not.toContain(code);
    const replay = page.url().split('/').at(-1);
    expect((await guest.request.post('/api/duelos/' + replay + '/abandonar', { data: {} })).status()).toBe(200);
    await page.getByRole('button', { name: 'Revancha', exact: true }).click();
    await guest.getByRole('button', { name: 'Rechazar', exact: true }).click();
    await expect(page.getByText(/ha rechazado tu revancha/)).toBeVisible();
    await page.reload();
    await expect(page.getByText(/ha rechazado tu revancha/)).toBeVisible();
    await expect(page.getByRole('button', { name: 'Revancha', exact: true })).toHaveCount(0);
  } finally {
    await mobile.close();
    await page.close();
    const { rows } = await pool.query('SELECT DISTINCT duelo_id FROM public.participantes_duelo WHERE usuario_id = ANY($1::bigint[])', [ids]);
    const games = rows.map(row => row.duelo_id);
    await pool.query('UPDATE public.duelos SET ganador_id = NULL WHERE id = ANY($1::bigint[])', [games]);
    await pool.query('DELETE FROM public.participantes_duelo WHERE duelo_id = ANY($1::bigint[])', [games]);
    await pool.query('DELETE FROM public.duelos WHERE id = ANY($1::bigint[])', [games]);
    await pool.query("DELETE FROM public.sesiones WHERE sess->>'userId' = ANY($1)", [ids]);
    await pool.query('DELETE FROM public.usuarios WHERE id = ANY($1::bigint[])', [ids]);
    await pool.end();
  }
});
