import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { config } from '../../backend/src/config.js';

test('dos jugadores: sala, conexión en tiempo real, borrador, envío evaluado y ganador persistente',async({browser},info)=>{
  test.setTimeout(150000);
  const contexts=await Promise.all([browser.newContext({viewport:{width:1440,height:1000}}),browser.newContext({viewport:{width:375,height:900}})]);
  const pages=await Promise.all(contexts.map(c=>c.newPage()));const users=[];const pool=new pg.Pool(config.database);let code;
  try{
    for(let i=0;i<2;i++){
      const alias='duel_e2e_'+randomUUID().replaceAll('-','').slice(0,10);
      const response=await pages[i].request.post('http://127.0.0.1:5173/api/auth/register',{data:{alias,email:alias+'@example.test',password:'Prueba segura 123',confirmPassword:'Prueba segura 123'}});
      expect(response.status()).toBe(201);users.push((await response.json()).user);
      if(i===1)expect((await pages[i].request.post('http://127.0.0.1:5173/api/perfil/editor',{data:{rivalNotifications:false}})).status()).toBe(200);
      await pages[i].goto('http://127.0.0.1:5173/duelos');
    }
    await pages[0].getByRole('button',{name:'Crear sala',exact:true}).click();
    await expect(pages[0].locator('.duel-room-code')).toBeVisible();code=await pages[0].locator('.duel-room-code').textContent();
    await expect(pages[0].getByText('Esperando rival…',{exact:true})).toBeVisible();
    expect((await pages[1].request.get(`http://127.0.0.1:5173/api/duelos/${code}`)).status()).toBe(404);
    await pages[1].getByLabel('Código de sala',{exact:true}).fill(code);
    await pages[1].getByRole('button',{name:'Unirse a la sala',exact:true}).click();
    for(const page of pages){
      await expect(page.locator('.duel-presentation')).toBeVisible();
      await expect(page.locator('.duel-matchup .duel-player')).toHaveCount(2);
      await expect(page.locator('.duel-matchup .rank-badge').first()).toContainText('Bronce');
      await expect(page.locator('.duel-matchup .duel-player-avatar').first()).toBeVisible();
    }
    await pages[0].screenshot({path:info.outputPath('presentacion-rival.png'),fullPage:true});
    await expect(pages[0].locator('.duel-presentation')).toHaveAttribute('data-stage','roulette');
    await pages[1].screenshot({path:info.outputPath('ruleta-movil.png'),fullPage:true});
    pages[0].once('dialog',d=>d.accept());await pages[0].reload();
    await expect(pages[0].locator('.duel-presentation')).toHaveAttribute('data-stage',/roulette|ready/);
    for(const page of pages){
      await expect(page.getByRole('textbox',{name:'Código de la solución Java'})).toBeVisible({timeout:20000});
      await expect(page.getByText('En directo',{exact:true})).toBeVisible();
      await expect(page.getByText('Partida en curso',{exact:true})).toBeVisible();
      expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    }
    const editor=pages[0].getByRole('textbox',{name:'Código de la solución Java'});
    await editor.fill('// Mi borrador de duelo');pages[0].once('dialog',d=>d.accept());await pages[0].reload();
    await expect(editor).toContainText('Mi borrador de duelo');
    await expect(pages[1].getByRole('textbox',{name:'Código de la solución Java'})).not.toContainText('Mi borrador de duelo');
    // Un intento incorrecto del rival aparece en la actividad del otro jugador.
    await pages[1].getByRole('textbox',{name:'Código de la solución Java'}).fill('public class Main { error }');
    await pages[1].getByRole('button',{name:'Enviar solución',exact:true}).click();
    await expect(pages[0].getByRole('list',{name:'Actividad de ambos jugadores'})).toContainText(users[1].alias+' ha enviado una solución');
    await expect(pages[0].getByRole('list',{name:'Actividad de ambos jugadores'})).toContainText('Error de compilación',{timeout:60000});
    await expect(pages[0].locator('.duel-notice')).toBeVisible();
    // Los avisos propios siguen activos; el rival silenciado conserva su actividad.
    await expect(pages[1].locator('.duel-notice')).toContainText('Tú · Intento');
    await pages[1].getByRole('button',{name:'Cerrar aviso del duelo'}).click();
    await editor.fill('public class Main { otro_error }');
    await pages[0].getByRole('button',{name:'Enviar solución',exact:true}).click();
    await expect(pages[0].locator('.submission-verdict')).toContainText('Error de compilación',{timeout:60000});
    await expect(pages[1].getByRole('list',{name:'Actividad de ambos jugadores'})).toContainText(users[0].alias+' ha enviado una solución');
    await expect(pages[1].locator('.duel-notice')).toHaveCount(0);
    const {rows:[exercise]}=await pool.query('SELECT e.id_en_fuente FROM public.duelos d JOIN public.ejercicios e ON e.id=d.ejercicio_id WHERE d.codigo=$1',[code]);
    const source=exercise.id_en_fuente==='116'?'import java.util.*; public class Main {public static void main(String[] a){int n=new Scanner(System.in).nextInt();while(n-->0)System.out.println("Hola mundo.");}}':await readFile(new URL(`../../judge/problems/${exercise.id_en_fuente}/Main.java`,import.meta.url),'utf8');
    await editor.fill(source);await pages[0].getByRole('button',{name:'Enviar solución',exact:true}).click();
    for(const page of pages)await expect(page.getByText(`Ganador: ${users[0].alias}`,{exact:true})).toBeVisible({timeout:90000});
    await expect(pages[0].getByRole('dialog',{name:'Has ganado el duelo',exact:true})).toBeVisible();
    await expect(pages[1].getByRole('dialog',{name:'Has perdido el duelo',exact:true})).toBeVisible();
    for(const [i,page] of pages.entries()){
      await page.screenshot({path:info.outputPath(`resultado-${i}.png`),fullPage:true});
      await page.getByRole('dialog').getByRole('button',{name:'Ver la partida',exact:true}).click();
    }
    await expect(pages[0].locator('.submission-verdict')).toContainText('Solución aceptada');
    await expect(pages[1].getByRole('heading',{name:'Tus envíos en este duelo'})).toHaveCount(1);
    await expect(pages[0].locator('.duel-event-list')).not.toContainText('Main.java');
    await pages[1].reload();await expect(pages[1].getByText(`Ganador: ${users[0].alias}`,{exact:true})).toBeVisible();
    await expect(pages[1].getByRole('dialog',{name:'Has perdido el duelo',exact:true})).not.toBeVisible();
    for(const [i,page] of pages.entries())await page.screenshot({path:info.outputPath(`duelo-${i}.png`),fullPage:true});
    await pages[1].getByRole('button',{name:'Cambiar a tema claro'}).click();
    await pages[1].evaluate(()=>{document.documentElement.style.fontSize='200%';});
    expect(await pages[1].evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    expect(await pages[1].locator('.duel-status').evaluate(node=>[...node.querySelectorAll('div,strong,p')].every(e=>e.scrollWidth<=e.clientWidth))).toBe(true);
    await pages[1].screenshot({path:info.outputPath('duelo-claro-200.png'),fullPage:true});
    await pages[1].evaluate(()=>{document.documentElement.style.fontSize='';});
    // Nueva sala: abandono confirmado y resultado recibido por el rival sin recargar.
    await Promise.all(pages.map(page=>page.goto('http://127.0.0.1:5173/duelos')));
    await pages[0].getByRole('button',{name:'Crear sala',exact:true}).click();
    await expect(pages[0].locator('.duel-room-code')).toBeVisible();
    const secondCode=await pages[0].locator('.duel-room-code').textContent();
    await pages[1].emulateMedia({reducedMotion:'reduce'});
    await pages[1].getByLabel('Código de sala',{exact:true}).fill(secondCode);
    await pages[1].getByRole('button',{name:'Unirse a la sala',exact:true}).click();
    await expect(pages[1].locator('.duel-presentation')).toHaveAttribute('data-stage','roulette');
    await expect(pages[1].locator('.duel-roulette-track')).toHaveCSS('transition-duration','0s');
    await expect(pages[1].locator('.duel-selected-exercise strong')).not.toBeEmpty();
    await pages[1].getByRole('button',{name:'Abandonar duelo',exact:true}).click();
    await pages[1].getByRole('dialog').getByRole('button',{name:'Abandonar y salir',exact:true}).click();
    await expect(pages[0].getByText(`Ganador: ${users[0].alias} por abandono del rival`,{exact:true})).toBeVisible();
    await expect(pages[0].getByRole('dialog',{name:'Has ganado el duelo',exact:true})).toContainText('Tu rival ha abandonado');
    await expect(pages[1].getByRole('dialog',{name:'Has perdido el duelo',exact:true})).toContainText('Has abandonado');
    for(const page of pages){
      await page.getByRole('dialog').getByRole('button',{name:'Ver la partida',exact:true}).click();
      await expect(page.locator('.duel-clock')).toContainText('Finalizado');
      await expect(page.locator('.duel-clock')).not.toContainText('empieza');
    }
  }finally{
    await Promise.all(contexts.map(c=>c.close()));
    const {rows:owned}=await pool.query('SELECT duelo_id FROM public.participantes_duelo WHERE usuario_id=ANY($1::bigint[])',[users.map(u=>u.id)]);
    const ids=owned.map(d=>d.duelo_id);
    await pool.query('UPDATE public.duelos SET ganador_id=NULL WHERE id=ANY($1::bigint[])',[ids]);
    await pool.query('DELETE FROM public.envios WHERE duelo_id=ANY($1::bigint[])',[ids]);
    await pool.query('DELETE FROM public.participantes_duelo WHERE duelo_id=ANY($1::bigint[])',[ids]);
    await pool.query('DELETE FROM public.duelos WHERE id=ANY($1::bigint[])',[ids]);
    await pool.query("DELETE FROM public.sesiones WHERE sess->>'userId'=ANY($1)",[users.map(u=>u.id)]);
    await pool.query('DELETE FROM public.usuarios WHERE id=ANY($1::bigint[])',[users.map(u=>u.id)]);await pool.end();
  }
});
