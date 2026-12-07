#!/usr/bin/env python3
"""Optional sanity smoke of the offline demo — NOT production functionality testing.
Requires Python playwright and a locally installed Chromium executable.
Uses inlined HTML/CSS/JS, so no web/network connection is needed.
"""
import asyncio
from pathlib import Path
from playwright.async_api import async_playwright
ROOT=Path(__file__).resolve().parents[1]
WEB=ROOT/'12_INTERACTIVE_REFERENCE'
HTML=(WEB/'index.html').read_text(encoding='utf-8').replace('<link rel="stylesheet" href="demo.css" />',f'<style>{(WEB/"demo.css").read_text(encoding="utf-8")}</style>').replace('<script src="demo.js" defer></script>',f'<script>{(WEB/"demo.js").read_text(encoding="utf-8")}</script>')
async def go():
 async with async_playwright() as p:
  browser=await p.chromium.launch(headless=True)
  for w,h in [(1672,941),(390,844)]:
   page=await browser.new_page(viewport={'width':w,'height':h})
   errors=[]
   page.on('pageerror',lambda exc:errors.append(str(exc)))
   await page.set_content(HTML)
   assert await page.get_by_role('heading',name='Zyrox #7134').count()==1
   assert await page.evaluate('document.documentElement.scrollWidth <= document.documentElement.clientWidth')
   assert not errors,errors
   await page.get_by_role('tab',name='Match History').click()
   assert await page.get_by_role('tab',name='Match History').get_attribute('aria-selected')=='true'
   await page.get_by_role('button',name='Open illustrative match 1').click()
   assert await page.locator('dialog').evaluate('(e)=>e.open')
   await page.locator('#close-dialog').click()
   if w==390:
    await page.get_by_role('button',name='Open navigation').click()
    assert await page.locator('#sidebar').evaluate('(e)=>e.classList.contains("open")')
    await page.keyboard.press('Escape')
    assert not await page.locator('#sidebar').evaluate('(e)=>e.classList.contains("open")')
   await page.close()
  await browser.close()
 print('PASS: offline demo smoke at desktop + mobile. This does NOT verify the actual V3 product.')
if __name__=='__main__':asyncio.run(go())
