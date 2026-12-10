import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { config } from '../../backend/src/config.js';

test('editor de perfil sin solapamientos, menú móvil y orden de práctica independiente del escritorio',async({page},info)=>{
  const alias='responsive_'+randomUUID().replaceAll('-','').slice(0,10);
  const pool=new pg.Pool(config.database);let user;
  try{
    const response=await page.request.post('/api/auth/register',{data:{alias,email:alias+'@example.test',password:'Prueba segura 123',confirmPassword:'Prueba segura 123'}});
    expect(response.status()).toBe(201);user=(await response.json()).user;
    await page.setViewportSize({width:1908,height:900});await page.goto('/cuenta?seccion=editor');
    await expect(page.getByRole('textbox',{name:'Vista previa del editor Java'})).toBeVisible();
    await page.getByRole('button',{name:'Guardar preferencias',exact:true}).scrollIntoViewIfNeeded();
    const controls=await page.locator('.editor-appearance').boundingBox(),footer=await page.locator('.editor-save-footer').boundingBox();
    expect(controls.y+controls.height).toBeLessThanOrEqual(footer.y);
    await page.screenshot({path:info.outputPath('editor-escritorio.png'),fullPage:true});
    await page.setViewportSize({width:375,height:900});
    await page.evaluate(()=>window.scrollTo(0,0));
    const menu=page.getByRole('button',{name:'Abrir menú de navegación'});
    await expect(menu).toBeVisible();await expect(page.getByRole('navigation',{name:'Navegación principal'})).not.toBeVisible();
    await menu.click();await expect(page.getByRole('navigation',{name:'Navegación principal'})).toBeVisible();
    await page.keyboard.press('Escape');await expect(menu).toBeFocused();
    const sidebar=page.locator('.account-sidebar'),logout=sidebar.getByRole('button',{name:/Cerrar sesión/});
    const navigation=await sidebar.getByRole('navigation').boundingBox(),logoutBox=await logout.boundingBox();
    expect(logoutBox.y).toBeGreaterThanOrEqual(navigation.y+navigation.height);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
    await page.screenshot({path:info.outputPath('perfil-movil.png'),fullPage:true});
    await menu.click();await page.getByRole('navigation',{name:'Navegación principal'}).getByRole('link',{name:'Ejercicios',exact:true}).click();
    await expect(page).toHaveURL('/ejercicios');await expect(page.getByRole('navigation',{name:'Navegación principal'})).not.toBeVisible();
    const row=page.locator('.catalog-table tbody tr').first();await row.getByRole('button').click();
    await page.getByRole('link',{name:'Resolver ejercicio'}).click();
    await page.setViewportSize({width:1440,height:1000});
    await page.getByRole('button',{name:'Editor a la izquierda',exact:true}).click();
    const editor=page.getByRole('textbox',{name:'Código de la solución Java'});await editor.fill('// borrador que se conserva al cambiar de tamaño');
    await page.setViewportSize({width:375,height:900});
    await expect(page.locator('.practice-panel').first()).toHaveAttribute('data-panel','statement');
    await expect(page.getByRole('button',{name:'Editor a la izquierda',exact:true})).not.toBeVisible();
    await expect(editor).toContainText('borrador que se conserva');
    const statement=await page.locator('[data-panel="statement"]').boundingBox(),result=await page.locator('.result-panel').boundingBox();
    expect(statement.y+statement.height).toBeLessThanOrEqual(result.y);
    await page.screenshot({path:info.outputPath('practica-movil.png'),fullPage:true});
    await page.setViewportSize({width:1440,height:1000});
    await expect(page.locator('.practice-panel').first()).toHaveAttribute('data-panel','solution');
    await expect(editor).toContainText('borrador que se conserva');
    await page.setViewportSize({width:375,height:900});
    await page.getByRole('button',{name:'Cambiar a tema claro'}).click();
    await page.evaluate(()=>{document.documentElement.style.fontSize='200%';});
    expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBe(true);
  }finally{
    if(user){await pool.query("DELETE FROM public.sesiones WHERE sess->>'userId'=$1",[user.id]);await pool.query('DELETE FROM public.usuarios WHERE id=$1',[user.id]);}await pool.end();
  }
});
