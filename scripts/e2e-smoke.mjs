import { spawn } from 'node:child_process';
import puppeteer from 'puppeteer-core';
const PORT = 4737;
const BASE = `http://127.0.0.1:${PORT}`;
const ALLOWED = [/ReactNativeWebView is not available/, /Failed to load resource/];
let passed = 0;
const ok = (c, l) => { if (!c) throw new Error('FAIL: ' + l); passed++; console.log('  ok - ' + l); };
const server = spawn('npx', ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], { shell: true, stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
let browser;
try {
  let up = false;
  for (let i = 0; i < 40 && !up; i++) { try { up = (await fetch(BASE)).ok; } catch { await wait(250); } }
  ok(up, 'preview 기동');
  browser = await puppeteer.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const page = await browser.newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error' && !ALLOWED.some((re) => re.test(m.text()))) errs.push(m.text()); });
  page.on('pageerror', (e) => { if (!ALLOWED.some((re) => re.test(e.message))) errs.push(e.message); });
  await page.setViewport({ width: 390, height: 844 });

  const text = () => page.evaluate(() => document.body.innerText);
  const noBad = async (label) => {
    const t = await text();
    for (const bad of ['NaN', 'undefined', 'Infinity', '[object']) ok(!t.includes(bad), `${label} — 노출 없음: ${bad}`);
  };

  // 1) 손상 localStorage 내성 — 쓰레기 값 주입 후 진입
  await page.goto(BASE, { waitUntil: 'networkidle0' });
  await page.evaluate(() => localStorage.setItem('biorhythm.birth', '{"broken": true'));
  await page.reload({ waitUntil: 'networkidle0' });
  ok((await text()).includes('바이오리듬'), '손상 저장소에도 온보딩 화면 렌더');
  await noBad('손상 저장소');

  // 2) 생년월일 입력 → 결과 화면
  await page.evaluate(() => {
    const el = document.querySelector('.field-input');
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, '1995-05-15');
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.evaluate(() => { [...document.querySelectorAll('button')].find((b) => b.innerText.includes('리듬 확인하기'))?.click(); });
  await wait(300);
  const t2 = await text();
  ok(t2.includes('오늘의 종합 컨디션'), '결과 화면 진입');
  ok(t2.includes('신체') && t2.includes('감성') && t2.includes('지성'), '세 리듬 표시');
  ok(/[+\-]?\d+%/.test(t2), '리듬 퍼센트 표시');
  ok(/\d+점/.test(t2), '종합 점수 표시');
  ok(t2.includes('참고용'), '면책 문구 표시');
  ok(await page.evaluate(() => document.querySelectorAll('svg path').length >= 3), 'SVG 그래프 곡선 렌더');
  await noBad('결과 화면');

  // 3) 저장 확인
  const saved = await page.evaluate(() => localStorage.getItem('biorhythm.birth'));
  ok(saved === '1995-05-15', 'biorhythm. 프리픽스로 저장');

  // 4) 리로드 영속성
  await page.reload({ waitUntil: 'networkidle0' });
  ok((await text()).includes('오늘의 종합 컨디션'), '리로드 후에도 결과 유지');
  await noBad('리로드 후');

  // 5) 초기화 버튼 → 온보딩 복귀
  await page.evaluate(() => document.querySelector('.btn-icon')?.click());
  await wait(200);
  ok((await text()).includes('리듬 확인하기'), '초기화 후 온보딩 복귀');
  ok(await page.evaluate(() => localStorage.getItem('biorhythm.birth') === null), '저장값 삭제됨');

  // 6) 미래 날짜 거부
  await page.evaluate(() => {
    const el = document.querySelector('.field-input');
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set.call(el, '2199-01-01');
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  });
  await page.evaluate(() => { [...document.querySelectorAll('button')].find((b) => b.innerText.includes('리듬 확인하기'))?.click(); });
  await wait(200);
  ok((await text()).includes('생년월일을 선택'), '미래 날짜 거부 안내');

  ok(errs.length === 0, '콘솔 에러 0건' + (errs.length ? ' — ' + errs[0] : ''));
  console.log(`\nE2E SMOKE PASS — ${passed} assertions`);
} finally { await browser?.close(); server.kill(); }
