// node shotg.js out_dir job1 job2 ...   job = "name|query"
const { chromium } = require('playwright'); const { spawn } = require('child_process'); const fs = require('fs');
(async () => { const srv = spawn('python3', ['-m', 'http.server', '8765', '--bind', '127.0.0.1'], { cwd: '/home/user', stdio: 'ignore' }); await new Promise(r => setTimeout(r, 900)); let bad = 0;
  try { const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); const out = process.argv[2];
    for (const job of process.argv.slice(3)) { const [name, q] = job.split('|'); const p = await b.newPage({ viewport: { width: 1200, height: 400 } }); const errs = []; p.on('pageerror', e => errs.push(String(e))); p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
      await p.goto('http://127.0.0.1:8765/r3d/gameart.html?' + q); await p.waitForFunction(() => document.title !== '', null, { timeout: 120000 }).catch(() => errs.push('timeout'));
      const t = await p.title(); const d = await p.evaluate(() => [window.__png, window.__meta]); if (t !== 'ready' || !d[0]) { bad++; console.log('FAIL', name, t, errs.slice(0, 3).join(' | ')); } else { const m = d[0].match(/^data:image\/(\w+);base64,(.*)$/); fs.writeFileSync(out + '/' + name + '.' + m[1], Buffer.from(m[2], 'base64')); if (d[1]) fs.writeFileSync(out + '/' + name + '.json', JSON.stringify(d[1])); console.log('ok', name, m[1], errs.slice(0, 2).join(' | ')); }
      await p.close(); }
    await b.close(); } finally { srv.kill(); } process.exit(bad ? 1 : 0); })();
