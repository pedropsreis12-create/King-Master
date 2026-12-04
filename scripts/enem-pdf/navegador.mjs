// Edge invisível (headless) com pdf.js, para ler o texto com posição e recortar figuras das provas.
// Uso: const nav = await abrirNavegador({ pastas: { '/pdf/': pastaDosPdfs, '/pdfjs/': pastaDoPdfjs } }); await nav.ev('...'); nav.fechar();
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';

const TIPOS = { '.js': 'text/javascript', '.html': 'text/html', '.pdf': 'application/pdf' };
const PAGINA = `<!doctype html><meta charset="utf-8"><script src="/pdfjs/pdf.min.js"></script><script>
pdfjsLib.GlobalWorkerOptions.workerSrc = '/pdfjs/pdf.worker.min.js';
let doc = null, telas = {};
// Abre um PDF e devolve, por página, o tamanho, os textos com posição (pontos PDF, origem no canto de cima) e as imagens.
window.abrir = async (nome, escala) => {
  doc = await pdfjsLib.getDocument('/pdf/' + nome).promise; telas = {};
  const paginas = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const p = await doc.getPage(n), vp = p.getViewport({ scale: 1 }), tc = await p.getTextContent();
    // Espaço que vem como item separado: marca a palavra seguinte com "e" (espaço antes), para não colar as palavras.
    let espaco = false;
    const itens = tc.items.filter(i => { if (i.str && i.str.trim()) { i.e = espaco || /^\s/.test(i.str); espaco = /\s$/.test(i.str); return true; } if (i.str) espaco = true; return false; }).map(i => {
      const [a, b, c, d, e, f] = pdfjsLib.Util.transform(vp.transform, i.transform), alt = Math.hypot(c, d);
      // Texto girado (rótulo de eixo): caixa em pé, marcada com r.
      if (Math.abs(b) > Math.abs(a)) return { s: i.str, x: +(e - alt).toFixed(1), y: +(f - i.width).toFixed(1), w: +alt.toFixed(1), h: +i.width.toFixed(1), f: tc.styles[i.fontName]?.fontFamily || '', fn: i.fontName, r: 1, e: i.e ? 1 : 0 };
      return { s: i.str, x: +e.toFixed(1), y: +(f - alt).toFixed(1), w: +i.width.toFixed(1), h: +alt.toFixed(1), f: tc.styles[i.fontName]?.fontFamily || '', fn: i.fontName, e: i.e ? 1 : 0 };
    });
    // Caixas das imagens e dos desenhos (gráficos vetoriais) da página.
    const ops = await p.getOperatorList(), O = pdfjsLib.OPS, imgs = [];
    let m = [[1, 0, 0, 1, 0, 0]];
    const mult = (x, y) => { const t = m[m.length - 1]; return [t[0] * x + t[2] * y + t[4], t[1] * x + t[3] * y + t[5]]; };
    const mat = (A, B) => [A[0]*B[0]+A[2]*B[1], A[1]*B[0]+A[3]*B[1], A[0]*B[2]+A[2]*B[3], A[1]*B[2]+A[3]*B[3], A[0]*B[4]+A[2]*B[5]+A[4], A[1]*B[4]+A[3]*B[5]+A[5]];
    const caixa = pts => { const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]); const [x0, y0] = vp.convertToViewportPoint(Math.min(...xs), Math.max(...ys)), [x1, y1] = vp.convertToViewportPoint(Math.max(...xs), Math.min(...ys)); return [+Math.min(x0,x1).toFixed(1), +Math.min(y0,y1).toFixed(1), +Math.max(x0,x1).toFixed(1), +Math.max(y0,y1).toFixed(1)]; };
    for (let k = 0; k < ops.fnArray.length; k++) {
      const fn = ops.fnArray[k], arg = ops.argsArray[k];
      if (fn === O.save) m.push(m[m.length - 1].slice());
      else if (fn === O.restore) { if (m.length > 1) m.pop(); }
      else if (fn === O.transform) m[m.length - 1] = mat(m[m.length - 1], arg);
      else if (fn === O.paintImageXObject || fn === O.paintInlineImageXObject || fn === O.paintImageMaskXObject || fn === O.paintJpegXObject)
        imgs.push(['img', ...caixa([mult(0, 0), mult(1, 0), mult(0, 1), mult(1, 1)])]);
      else if (fn === O.constructPath) {
        const nums = arg[1] || [], pts = [];
        // arg[0] = operações, arg[1] = números; retângulos (re) usam x,y,w,h.
        let j = 0;
        for (const op of arg[0]) {
          if (op === O.rectangle) { const [x, y, w, h] = nums.slice(j, j + 4); pts.push(mult(x, y), mult(x + w, y + h)); j += 4; }
          else if (op === O.moveTo || op === O.lineTo) { pts.push(mult(nums[j], nums[j + 1])); j += 2; }
          else if (op === O.curveTo) { pts.push(mult(nums[j + 4], nums[j + 5])); j += 6; }
          else if (op === O.curveTo2 || op === O.curveTo3) { pts.push(mult(nums[j + 2], nums[j + 3])); j += 4; }
        }
        if (pts.length) imgs.push(['vet', ...caixa(pts)]);
      }
    }
    paginas.push({ n, w: +vp.width.toFixed(1), h: +vp.height.toFixed(1), itens, imgs });
  }
  return paginas;
};
// Recorta um retângulo (em pontos PDF) da página como webp em base64.
window.recortar = async (n, x0, y0, x1, y1, escala = 2.5) => {
  if (!telas[n]) {
    const p = await doc.getPage(n), vp = p.getViewport({ scale: escala }), c = document.createElement('canvas');
    c.width = vp.width; c.height = vp.height;
    await p.render({ canvasContext: c.getContext('2d'), viewport: vp, background: 'white' }).promise;
    telas = { [n]: c }; // guarda só a página atual
  }
  const c = telas[n], s = escala, o = document.createElement('canvas');
  o.width = Math.max(1, Math.round((x1 - x0) * s)); o.height = Math.max(1, Math.round((y1 - y0) * s));
  const g = o.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, o.width, o.height);
  g.drawImage(c, Math.round(x0 * s), Math.round(y0 * s), o.width, o.height, 0, 0, o.width, o.height);
  return o.toDataURL('image/webp', 0.82).split(',')[1];
};
</script>`;

export async function abrirNavegador({ pastas }) {
    const srv = http.createServer((q, r) => {
        const url = decodeURIComponent(q.url.split('?')[0]);
        if (url === '/') { r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end(PAGINA); }
        const base = Object.keys(pastas).find(p => url.startsWith(p));
        const raiz = base && path.resolve(pastas[base]), arquivo = base && path.resolve(raiz, '.' + url.slice(base.length - 1));
        if (!arquivo || !arquivo.startsWith(raiz) || !fs.existsSync(arquivo)) { r.writeHead(404); return r.end(); }
        r.writeHead(200, { 'Content-Type': TIPOS[path.extname(arquivo)] || 'application/octet-stream' });
        fs.createReadStream(arquivo).pipe(r);
    }).listen(0);
    const porta = srv.address().port, perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'enem-edge-'));
    const exe = ['C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', 'C:/Program Files/Microsoft/Edge/Application/msedge.exe'].find(f => fs.existsSync(f));
    const proc = spawn(exe, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${perfil}`, '--no-first-run', '--disable-sync', 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
    const wsUrl = await new Promise((ok, no) => { let b = ''; proc.stderr.on('data', d => { b += d; const m = b.match(/ws:\/\/\S+/); if (m) ok(m[0]); }); setTimeout(() => no(new Error('sem navegador')), 20000); });
    const base = wsUrl.replace('ws://', 'http://').split('/devtools')[0];
    const aba = (await (await fetch(base + '/json/list')).json()).find(t => t.type === 'page');
    const ws = new WebSocket(aba.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
    let id = 0; const espera = new Map();
    ws.onmessage = m => { const d = JSON.parse(m.data); if (d.id) espera.get(d.id)?.(d); };
    const cmd = (method, params = {}) => new Promise(r => { const n = ++id; espera.set(n, r); ws.send(JSON.stringify({ id: n, method, params })); });
    await cmd('Runtime.enable'); await cmd('Page.enable');
    await cmd('Page.navigate', { url: `http://localhost:${porta}/` });
    await new Promise(r => setTimeout(r, 1500));
    const ev = async expr => {
        const r = await cmd('Runtime.evaluate', { expression: `(async()=>{${expr}})()`, awaitPromise: true, returnByValue: true });
        if (r.result?.exceptionDetails) throw new Error(r.result.exceptionDetails.exception?.description || r.result.exceptionDetails.text);
        return r.result?.result?.value;
    };
    return {
        ev,
        abrir: nome => ev(`return await abrir(${JSON.stringify(nome)})`),
        async foto() {
            const [w, h] = await ev('return [document.body.scrollWidth, document.body.scrollHeight]');
            await cmd('Emulation.setDeviceMetricsOverride', { width: Math.max(400, w), height: Math.max(200, h), deviceScaleFactor: 1, mobile: false });
            return (await cmd('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true })).result.data;
        },
        recortar: (n, x0, y0, x1, y1) => ev(`return await recortar(${n}, ${x0}, ${y0}, ${x1}, ${y1})`),
        fechar() { ws.close(); proc.kill(); srv.close(); setTimeout(() => { try { fs.rmSync(perfil, { recursive: true, force: true }); } catch {} }, 800); }
    };
}
