import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import { createApp } from '../../backend/src/app.js';
import { attachDuelSockets } from '../../backend/src/duelos/socket.js';
import { temporaryDatabase } from '../helpers/database.mjs';

test('clasificatoria: búsqueda, cancelación, rival automático, recarga y puntos por rendición',async({browser},info)=>{
  test.setTimeout(90000);
  const database=temporaryDatabase(),{pool}=database,contexts=[],users=[];
  let server,vite,store,closeSockets;
  try{
    await database.prepare();
    const service=createApp({pool,sessionSecret:'ranked-e2e-1234567890123456789012345',origin:'http://127.0.0.1',duelLimit:1000});store=service.store;
    server=service.app.listen(0,'127.0.0.1');await new Promise(resolve=>server.once('listening',resolve));
    const target=`http://127.0.0.1:${server.address().port}`;
    vite=await createServer({root:fileURLToPath(new URL('../../frontend/',import.meta.url)),
      configFile:fileURLToPath(new URL('../../frontend/vite.config.js',import.meta.url)),
      logLevel:'error',server:{host:'127.0.0.1',port:0,strictPort:false,proxy:{'/api':{target,ws:true}}}});
    await vite.listen();
    const origin=`http://127.0.0.1:${vite.httpServer.address().port}`;
    service.allowedOrigins.clear();service.allowedOrigins.add(origin);
    closeSockets=attachDuelSockets(server,{pool,...service});
    contexts.push(...await Promise.all([browser.newContext({baseURL:origin,viewport:{width:1440,height:1000}}),browser.newContext({baseURL:origin,viewport:{width:375,height:900}})]));
    const pages=await Promise.all(contexts.map(c=>c.newPage()));
    for(const page of pages){
      page.on('dialog',dialog=>dialog.accept());
      const alias='rank_e2e_'+randomUUID().replaceAll('-','').slice(0,10);
      const response=await page.request.post('/api/auth/register',{data:{alias,email:alias+'@example.test',password:'Prueba segura 123',confirmPassword:'Prueba segura 123'}});
      expect(response.status()).toBe(201);users.push((await response.json()).user);
      await page.goto('/duelos');
    }
    await expect(pages[0].getByRole('heading',{name:'Partida clasificatoria'})).toBeVisible();
    await pages[0].getByRole('button',{name:'Buscar rival',exact:true}).click();
    await expect(pages[0].getByText('Buscando rival…',{exact:true})).toBeVisible();
    await expect(pages[0].getByRole('button',{name:'Crear sala',exact:true})).toBeDisabled();
    await pages[0].getByRole('navigation',{name:'Navegación principal'}).getByRole('link',{name:'Clasificación',exact:true}).click();
    await expect(pages[0].getByRole('dialog',{name:'¿Cancelar la búsqueda y salir?'})).toBeVisible();
    await pages[0].getByRole('button',{name:'Seguir buscando',exact:true}).click();
    await pages[0].getByRole('button',{name:'Cancelar búsqueda',exact:true}).click();
    await expect(pages[0].getByRole('button',{name:'Buscar rival',exact:true})).toBeEnabled();
    await pages[0].getByRole('button',{name:'Buscar rival',exact:true}).click();
    await expect(pages[0].getByText('Buscando rival…',{exact:true})).toBeVisible();
    await pages[0].reload();
    await expect(pages[0].getByText('Buscando rival…',{exact:true})).toBeVisible();
    await pages[0].screenshot({path:info.outputPath('busqueda-escritorio.png'),fullPage:true});
    await pages[1].getByRole('button',{name:'Cambiar a tema claro'}).click();
    await pages[1].evaluate(()=>{document.documentElement.style.fontSize='200%';});
    expect(await pages[1].evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await pages[1].screenshot({path:info.outputPath('clasificatorias-movil-claro-200.png'),fullPage:true});
    await pages[1].evaluate(()=>{document.documentElement.style.fontSize='';});
    await pages[1].getByRole('button',{name:'Buscar rival',exact:true}).click();
    for(const page of pages){
      await expect(page).toHaveURL(/\/duelos\/[A-F0-9]{12}$/,{timeout:15000});
      await expect(page.getByRole('heading',{name:'Duelo clasificatorio',exact:true})).toBeVisible();
      await expect(page.locator('.duel-presentation')).toBeVisible();
    }
    const code=await pages[0].locator('.duel-room-code').textContent();
    await expect(pages[1].locator('.duel-room-code')).toHaveText(code);
    await pages[0].reload();
    await expect(pages[0].locator('.duel-room-code')).toHaveText(code);
    await pages[1].getByRole('button',{name:'Abandonar duelo',exact:true}).click();
    await expect(pages[1].getByRole('dialog')).toContainText('Perderás los puntos de una derrota normal.');
    await pages[1].getByRole('button',{name:'Abandonar y salir',exact:true}).click();
    await expect(pages[0].getByRole('dialog',{name:'Has ganado el duelo',exact:true})).toContainText('+25 puntos');
    await expect(pages[1].getByRole('dialog',{name:'Has perdido el duelo',exact:true})).toContainText('-25 puntos');
    for(const [i,page] of pages.entries()){
      const {user}=await (await page.request.get('/api/auth/me')).json();expect(user.puntuacion).toBe(i===0?1025:975);
      await page.screenshot({path:info.outputPath(`puntos-${i}.png`),fullPage:true});
      await page.getByRole('button',{name:'Ver la partida',exact:true}).click();
    }
    await pages[0].reload();await expect(pages[0].locator('.duel-outcome')).toContainText('+25 puntos');
    expect((await (await pages[0].request.get('/api/auth/me')).json()).user.puntuacion).toBe(1025);
    await pages[0].getByRole('link',{name:'Volver a duelos',exact:true}).first().click();
    const history = pages[0].getByRole('region', { name: 'Historial de duelos' });
    await expect(history.getByRole('link', { name: /Ver resumen/ })).toHaveAttribute('href', '/duelos/' + code);
    await expect(history.locator('tbody')).toContainText('Clasificatoria');
    await expect(history.locator('tbody')).toContainText('Victoria');
    await expect(history.locator('tbody')).toContainText('+25 puntos');
    // Dos únicos jugadores plata/diamante: tras la espera se emparejan sin tope de puntos.
    await pool.query('UPDATE public.usuarios SET puntuacion=2000 WHERE id=$1',[users[0].id]);
    await pool.query('UPDATE public.usuarios SET puntuacion=6500 WHERE id=$1',[users[1].id]);
    await pages[1].goto('/duelos');
    await pages[0].getByRole('button',{name:'Buscar rival',exact:true}).click();
    await expect(pages[0].getByText('Buscando rival…',{exact:true})).toBeVisible();
    await pool.query("UPDATE public.cola_clasificatoria SET creado_en=clock_timestamp()-interval '21 seconds' WHERE usuario_id=$1",[users[0].id]);
    await expect.poll(async()=>{
      const response=await pages[0].request.get('/api/duelos');
      return (await response.json()).clasificatoria?.ampliada;
    },{timeout:10000}).toBe(true);
    await pages[1].getByRole('button',{name:'Buscar rival',exact:true}).click();
    await expect(pages[1]).toHaveURL(/\/duelos\/[A-F0-9]{12}$/);
    const disconnectedCode=await pages[1].locator('.duel-room-code').textContent();
    await expect(pages[0]).toHaveURL(new RegExp(disconnectedCode+'$'),{timeout:15000});
    await expect(pages[0].getByRole('textbox',{name:'Código de la solución Java'})).toBeVisible({timeout:20000});
    // El aviso explica el plazo sin mostrar una hora exacta.
    await contexts[1].close();
    await pool.query(`UPDATE public.participantes_duelo p SET ultima_presencia=clock_timestamp()-interval '25 seconds'
      FROM public.duelos d WHERE d.id=p.duelo_id AND d.codigo=$1 AND p.usuario_id=$2`,[disconnectedCode,users[1].id]);
    const warning=pages[0].getByText('Tu rival está sin conexión. La partida terminará si no vuelve en los 60 segundos de reconexión.',{exact:true});
    await expect(warning).toBeVisible({timeout:10000});
    await expect(warning).not.toContainText(/\d{1,2}:\d{2}/);
    // Agotar la gracia termina la partida sin las consultas del rival.
    await pool.query(`UPDATE public.participantes_duelo p SET ultima_presencia=clock_timestamp()-interval '61 seconds'
      FROM public.duelos d WHERE d.id=p.duelo_id AND d.codigo=$1 AND p.usuario_id=$2`,[disconnectedCode,users[1].id]);
    await expect(pages[0].getByRole('dialog',{name:'Has ganado el duelo',exact:true})).toContainText('recompensa reducida');
    await expect(pages[0].getByRole('dialog',{name:'Has ganado el duelo',exact:true})).toContainText('+11 puntos');
    const {rows:[loser]}=await pool.query('SELECT puntuacion FROM public.usuarios WHERE id=$1',[users[1].id]);
    expect(loser.puntuacion).toBe(6445);
  }finally{
    await Promise.all(contexts.map(c=>c.close()));
    closeSockets?.();await vite?.close();
    if(server)await new Promise(resolve=>server.close(resolve));
    store?.close();await database.close();
  }
});
