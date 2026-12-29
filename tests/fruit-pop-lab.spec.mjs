// Run from repository root with: npm install --no-save @playwright/test && npx playwright install chromium && npx playwright test tests/fruit-pop-lab.spec.mjs
// Requires installed Chromium browser for Playwright. Does not submit/publish anything.
import { test, expect } from '@playwright/test';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const url=pathToFileURL(resolve('preview/fruit-pop-lab.html')).href;
test('60-second full game and restart',async ({page})=>{
  test.setTimeout(90000);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);
  await expect(page.locator('.tile')).toHaveCount(48);
  await page.locator('#start').click();
  await expect(page.locator('.tile:not([disabled])')).toHaveCount(48);
  await expect(page.locator('#time')).toHaveText('60');
  await expect(page.locator('#time')).toHaveText('59',{timeout:3500});
  await expect(page.locator('#time')).toHaveText('0',{timeout:65000});
  await expect(page.locator('#message')).toContainText('Time up!');
  await expect(page.locator('.tile:disabled')).toHaveCount(48);
  await page.locator('#start').click();
  await expect(page.locator('#time')).toHaveText('60');
  expect(errors).toEqual([]);
});
test('mobile layout and scoring',async ({page})=>{
  await page.setViewportSize({width:390,height:844});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto(url);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth)).toBeTruthy();
  await page.locator('#start').click();
  let scored=false;
  for(let i=0;i<48;i++){
    await page.locator('.tile').nth(i).click();
    if(Number(await page.locator('#score').innerText())>0){scored=true;break;}
  }
  expect(scored).toBeTruthy();
  await page.locator('#sound').click();
  await expect(page.locator('#sound')).toHaveAttribute('aria-pressed','true');
  await page.locator('#start').click();
  await expect(page.locator('#score')).toHaveText('0');
  expect(errors).toEqual([]);
});
