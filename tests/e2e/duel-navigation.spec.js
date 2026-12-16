import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { config } from '../../backend/src/config.js';

test('cancelar elimina la sala; enlaces, Atrás y cerrar sesión confirman la salida',async({browser})=>{
  test.setTimeout(90000);
  const contexts=await Promise.all([browser.newContext(),browser.newContext()]);
  const pages=await Promise.all(contexts.map(c=>c.newPage()));const users=[];const pool=new pg.Pool(config.database);
  async function create(page){await page.goto('http://127.0.0.1:5173/duelos');await page.getByRole('button',{name:'Crear sala',exact:true}).click();await expect(page.locator('.duel-room-code')).toBeVisible();return page.locator('.duel-room-code').textContent();}
  async function join(page,code){await page.goto('http://127.0.0.1:5173/duelos');await page.getByLabel('Código de sala',{exact:true}).fill(code);await page.getByRole('button',{name:'Unirse a la sala',exact:true}).click();await expect(page.locator('.duel-room-code')).toHaveText(code);}
  try{
    for(let i=0;i<2;i++){const alias='nav_'+randomUUID().replaceAll('-','').slice(0,12);const response=await pages[i].request.post('http://127.0.0.1:5173/api/auth/register',{data:{alias,email:alias+'@example.test',password:'Prueba segura 123',confirmPassword:'Prueba segura 123'}});expect(response.status()).toBe(201);users.push((await response.json()).user);}
    const waiting=await create(pages[0]);
    const otherTab=await contexts[0].newPage();await otherTab.goto(`http://127.0.0.1:5173/duelos/${waiting}`);await expect(otherTab.locator('.duel-room-code')).toHaveText(waiting);
    await pages[0].getByRole('button',{name:'Cancelar sala',exact:true}).click();
    await pages[0].getByRole('dialog').getByRole('button',{name:'Seguir en la sala'}).click();await expect(pages[0].locator('.duel-room-code')).toHaveText(waiting);
    await pages[0].getByRole('button',{name:'Cancelar sala',exact:true}).click();
    await pages[0].getByRole('dialog').getByRole('button',{name:'Cancelar sala y salir',exact:true}).click();
    await expect(pages[0]).toHaveURL('http://127.0.0.1:5173/duelos');
    await expect(otherTab).toHaveURL('http://127.0.0.1:5173/duelos');await otherTab.close();
    expect((await pool.query('SELECT id FROM public.duelos WHERE codigo=$1',[waiting])).rows.length).toBe(0);
    await expect(pages[0].locator('a[href="/duelos/' + waiting + '"]')).toHaveCount(0);
    const first=await create(pages[0]);await join(pages[1],first);
    const resume=await contexts[0].newPage();await resume.goto('http://127.0.0.1:5173/duelos');await expect(resume).toHaveURL(new RegExp(first+'$'));await resume.close();
    await expect(pages[0].locator('.duel-presentation')).toBeVisible();
    await pages[0].getByRole('link',{name:'Salir de la sala',exact:true}).click();
    await expect(pages[0].getByRole('dialog',{name:'¿Abandonar el duelo?'})).toBeVisible();
    await pages[0].getByRole('button',{name:'Seguir en la sala',exact:true}).click();await expect(pages[0]).toHaveURL(new RegExp(first+'$'));
    await pages[0].getByRole('navigation',{name:'Navegación principal'}).getByRole('link',{name:'Clasificación',exact:true}).click();
    await pages[0].getByRole('dialog').getByRole('button',{name:'Abandonar y salir',exact:true}).click();
    await expect(pages[0]).toHaveURL(/\/clasificacion$/);
    await expect(pages[1].getByRole('dialog',{name:'Has ganado el duelo',exact:true})).toBeVisible();
    await pages[1].getByRole('button',{name:'Ver la partida',exact:true}).click();
    expect((await pool.query('SELECT ganador_id FROM public.duelos WHERE codigo=$1',[first])).rows[0].ganador_id).toBe(users[1].id);
    const second=await create(pages[1]);await join(pages[0],second);
    await pages[0].evaluate(()=>history.back());
    await expect(pages[0].getByRole('dialog',{name:'¿Abandonar el duelo?'})).toBeVisible();
    await pages[0].getByRole('button',{name:'Seguir en la sala',exact:true}).click();await expect(pages[0]).toHaveURL(new RegExp(second+'$'));
    await pages[0].evaluate(()=>history.back());
    await pages[0].getByRole('dialog').getByRole('button',{name:'Abandonar y salir',exact:true}).click();
    await expect(pages[0]).toHaveURL(/\/duelos$/);
    await expect(pages[1].getByRole('dialog',{name:'Has ganado el duelo',exact:true})).toBeVisible();
    const logoutRoom=await create(pages[0]);
    async function logout(){await pages[0].getByRole('button',{name:'Menú de perfil'}).click();await pages[0].getByRole('menuitem',{name:'Cerrar sesión',exact:true}).click();}
    await logout();await pages[0].getByRole('button',{name:'Seguir en la sala',exact:true}).click();
    expect((await pages[0].request.get('http://127.0.0.1:5173/api/auth/me')).status()).toBe(200);
    await logout();await pages[0].getByRole('dialog').getByRole('button',{name:'Cancelar sala y salir',exact:true}).click();
    await expect(pages[0]).toHaveURL(/\/iniciar-sesion$/);
    expect((await pool.query('SELECT id FROM public.duelos WHERE codigo=$1',[logoutRoom])).rows.length).toBe(0);
    const expiredRoom=await create(pages[1]);
    await pool.query("DELETE FROM public.sesiones WHERE sess->>'userId'=$1",[users[1].id]);
    await expect(pages[1]).toHaveURL(/\/iniciar-sesion\?volver=/,{timeout:15000});
    await expect(pages[1].getByRole('heading',{name:'Iniciar sesión',exact:true})).toBeVisible();
    await expect(pages[1].getByRole('dialog',{name:'¿Abandonar el duelo?'})).not.toBeVisible();
    expect((await pool.query('SELECT estado FROM public.duelos WHERE codigo=$1',[expiredRoom])).rows[0].estado).toBe('en_espera');
  }finally{
    await Promise.all(contexts.map(c=>c.close()));
    const {rows}=await pool.query('SELECT duelo_id FROM public.participantes_duelo WHERE usuario_id=ANY($1::bigint[])',[users.map(u=>u.id)]);const ids=rows.map(d=>d.duelo_id);
    await pool.query('UPDATE public.duelos SET ganador_id=NULL WHERE id=ANY($1::bigint[])',[ids]);await pool.query('DELETE FROM public.envios WHERE duelo_id=ANY($1::bigint[])',[ids]);await pool.query('DELETE FROM public.participantes_duelo WHERE duelo_id=ANY($1::bigint[])',[ids]);await pool.query('DELETE FROM public.duelos WHERE id=ANY($1::bigint[])',[ids]);
    await pool.query("DELETE FROM public.sesiones WHERE sess->>'userId'=ANY($1)",[users.map(u=>u.id)]);await pool.query('DELETE FROM public.usuarios WHERE id=ANY($1::bigint[])',[users.map(u=>u.id)]);await pool.end();
  }
});
