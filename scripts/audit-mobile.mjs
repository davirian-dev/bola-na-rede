// Auditoria geométrica mobile 360/390/430px: overflow-x por rota.
// Uso: BASE_URL=http://localhost:3100 CHROME_PATH=/caminho/chrome node scripts/audit-mobile.mjs
// (O Chrome sandbox da VM não tem rede; rode num Chrome comum ou no PC.)
import puppeteer from 'puppeteer-core';

const BASE = process.env.BASE_URL || 'http://localhost:3100';
const routes = ['/', '/dashboard', '/new-career', '/competicoes', '/calendario', '/ranking', '/online', '/transferencias', '/desafios', '/noticias', '/loja-pix', '/entrar', '/arena-2d'];
const widths = [360, 390, 430];

const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || undefined,
  headless: 'new',
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});

for (const width of widths) {
  const page = await browser.newPage();
  await page.setViewport({ width, height: 800, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  // cria carreira rápida uma vez (persiste no localStorage do contexto)
  await page.goto(BASE + '/jogar', { waitUntil: 'networkidle2', timeout: 60000 }).catch(() => {});
  await new Promise(r => setTimeout(r, 2500));

  for (const route of routes) {
    await page.goto(BASE + route, { waitUntil: 'networkidle2', timeout: 60000 }).catch(e => console.log('NAV FAIL', route, e.message));
    await new Promise(r => setTimeout(r, 1200));
    const report = await page.evaluate((vw) => {
      const de = document.documentElement;
      const offenders = [];
      const els = document.querySelectorAll('body *');
      for (const el of els) {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.height === 0) continue;
        if (r.right > vw + 1 || r.left < -1) {
          // ignora quem está dentro de container com scroll horizontal intencional
          let p = el.parentElement, inScroller = false;
          while (p && p !== document.body) {
            const cs = getComputedStyle(p);
            if ((cs.overflowX === 'auto' || cs.overflowX === 'scroll') && p.scrollWidth > p.clientWidth) { inScroller = true; break; }
            p = p.parentElement;
          }
          if (inScroller) continue;
          const cs = getComputedStyle(el);
          if (cs.position === 'fixed' && r.width <= vw) continue;
          offenders.push({
            tag: el.tagName.toLowerCase(),
            cls: (el.className && typeof el.className === 'string') ? el.className.slice(0, 110) : '',
            text: (el.textContent || '').trim().slice(0, 40),
            left: Math.round(r.left), right: Math.round(r.right), w: Math.round(r.width),
          });
          if (offenders.length >= 14) break;
        }
      }
      return {
        innerWidth: window.innerWidth,
        docScrollWidth: de.scrollWidth,
        bodyScrollWidth: document.body.scrollWidth,
        offenders,
      };
    }, width);
    const bad = report.docScrollWidth > width + 1 || report.offenders.length > 0;
    console.log(`\n[${width}px] ${route} inner=${report.innerWidth} docSW=${report.docScrollWidth} bodySW=${report.bodyScrollWidth} ${bad ? 'OVERFLOW' : 'ok'}`);
    for (const o of report.offenders) console.log(`   <${o.tag}> l=${o.left} r=${o.right} w=${o.w} "${o.text}" .${o.cls}`);
    if (route === '/dashboard' && width === 390) {
      await page.screenshot({ path: '/tmp/bnr-dashboard-390.png' });
    }
  }
  await page.close();
}
await browser.close();
