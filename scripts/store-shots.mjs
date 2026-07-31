import { spawn } from 'node:child_process';
import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
const PORT = 4738;
const BASE = `http://127.0.0.1:${PORT}`;
mkdirSync('store-assets', { recursive: true });
const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { shell: true, stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const COPY = [
  '생년월일 하나로 보는 오늘의 리듬',
  '신체·감성·지성 3곡선 15일 흐름',
  '오늘의 컨디션 점수와 한 줄 조언',
];

let browser;
try {
  let up = false;
  for (let i = 0; i < 40 && !up; i++) { try { up = (await fetch(BASE)).ok; } catch { await wait(250); } }
  browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const page = await browser.newPage();
  // 636×1048 최종 — @2x이므로 뷰포트 318×524
  await page.setViewport({ width: 318, height: 524, deviceScaleFactor: 2 });
  await page.goto(BASE, { waitUntil: 'networkidle0' });
  await page.evaluate(() => localStorage.setItem('biorhythm.birth', '1995-05-15'));
  await page.reload({ waitUntil: 'networkidle0' });
  await wait(400);

  const banner = (msg) => page.evaluate((m) => {
    document.querySelector('.shot-banner')?.remove();
    const el = document.createElement('div');
    el.className = 'shot-banner';
    el.textContent = m;
    el.style.cssText = 'position:fixed;top:0;left:0;right:0;z-index:9999;background:#4338CA;color:#fff;font-weight:800;font-size:15px;text-align:center;padding:14px 12px;word-break:keep-all;font-family:inherit;';
    document.body.prepend(el);
    document.querySelector('.app').style.paddingTop = '76px';
    window.scrollTo(0, 0);
  }, msg);

  await banner(COPY[0]);
  await wait(150);
  await page.screenshot({ path: 'store-assets/shot1.png' });

  await banner(COPY[1]);
  await page.evaluate(() => document.querySelector('.chart-wrap')?.scrollIntoView({ block: 'center' }));
  await wait(150);
  await page.screenshot({ path: 'store-assets/shot2.png' });

  await banner(COPY[2]);
  await page.evaluate(() => window.scrollTo(0, 0));
  await wait(150);
  await page.screenshot({ path: 'store-assets/shot3.png' });

  console.log('shots done');
} finally { await browser?.close(); server.kill(); }
