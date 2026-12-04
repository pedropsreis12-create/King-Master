// Conferência visual: para cada questão sorteada, mostra lado a lado o trecho original do PDF e a versão extraída.
// Uso: node scripts/enem-pdf/conferir.mjs <pasta-dos-pdfs> <pasta-do-pdfjs> <pasta-de-saida> <quantas> [id-da-prova ...]
// Gera <saida>/conf-<prova>-<n>.png para olhar uma a uma.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { abrirNavegador } from './navegador.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const [PDFS, PDFJS, OUT, QUANTAS = '50', ...SO] = process.argv.slice(2);
fs.mkdirSync(OUT, { recursive: true });
const FONTES = JSON.parse(fs.readFileSync(path.join(RAIZ, 'scripts/enem-pdf/fontes.json'), 'utf8')).filter(f => !SO.length || SO.includes(f.id));
const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// Mesmo desenho do site (questoes-banco.js markdown): parágrafos, *itálico* e imagens.
const md = t => String(t).split(/\n{2,}/).map(b => { const m = b.match(/^!\[[^\]]*\]\(([^)]+)\)$/); if (m) return `<img src="data:image/webp;base64,${fs.readFileSync(path.join(RAIZ, m[1])).toString('base64')}">`; let p = esc(b); p = p.replace(/(^|\s)\*([^*\n]+)\*/g, '$1<em>$2</em>'); return `<p>${p}</p>`; }).join('');
const imgB64 = src => `data:image/webp;base64,${fs.readFileSync(path.join(RAIZ, src)).toString('base64')}`;

// Sorteio estável espalhado pelas provas.
const todas = [];
for (const f of FONTES) { const arq = path.join(RAIZ, 'dados/questoes-enem', `${f.id}.json`); if (fs.existsSync(arq)) for (const q of JSON.parse(fs.readFileSync(arq, 'utf8')).questoes) todas.push({ f, q }); }
let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
const amostra = todas.map(x => [rnd(), x]).sort((a, b) => a[0] - b[0]).slice(0, +QUANTAS).map(x => x[1]).sort((a, b) => a.f.id.localeCompare(b.f.id) || a.q.n - b.q.n);

const nav = await abrirNavegador({ pastas: { '/pdf/': PDFS, '/pdfjs/': PDFJS } });
try {
    let aberta = '';
    for (const { f, q } of amostra) {
        if (aberta !== f.arquivo) { await nav.abrir(f.arquivo); aberta = f.arquivo; }
        const originais = [];
        for (const [pag, x0, y0, x1, y1] of q.trechos) originais.push(await nav.recortar(pag, x0 - 4, y0 - 4, x1 + 4, y1 + 4));
        const html = `<div style="display:flex;gap:16px;font:15px/1.45 Arial,sans-serif;background:#fff;color:#111;width:1180px;padding:10px">
          <div style="flex:1">${originais.map(b => `<img style="max-width:100%;display:block;margin-bottom:6px;border:1px solid #ccc" src="data:image/webp;base64,${b}">`).join('')}</div>
          <div style="flex:1;border-left:3px solid #3b82f6;padding-left:12px"><b>${esc(f.id)} · questão ${q.n} · gabarito ${'ABCDE'[q.correta] || 'anulada'}</b>
          <div style="max-width:560px">${md(q.contexto).replace(/<img /g, '<img style="max-width:100%;display:block;margin:6px 0" ')}</div>
          ${q.alternativas.map((a, k) => `<div style="display:flex;gap:8px;margin:4px 0;${k === q.correta ? 'background:#dcfce7' : ''}"><b>${a.letra}</b>${a.imagem ? `<img style="max-width:480px" src="${imgB64(a.imagem)}">` : `<span>${esc(a.texto)}</span>`}</div>`).join('')}</div></div>`;
        await nav.ev(`document.body.style.margin='0';document.body.innerHTML=${JSON.stringify(html)};await new Promise(r=>setTimeout(r,200));`);
        const png = await nav.foto();
        fs.writeFileSync(path.join(OUT, `conf-${f.id}-${q.n}.png`), Buffer.from(png, 'base64'));
    }
    console.log('conferidas', amostra.length);
} finally { nav.fechar(); setTimeout(() => process.exit(), 1500); }
