// Extrai as questões das provas oficiais do ENEM (PDF do INEP) para dados/questoes-enem/.
// Uso: node scripts/enem-pdf/extrair.mjs <pasta-dos-pdfs> <pasta-do-pdfjs> [id-da-prova ...]
// Para cada prova: texto do enunciado e das alternativas, figuras recortadas da página (webp) e gabarito oficial.
// Linhas com fórmula (frações, índices, expoentes) viram imagem recortada do próprio PDF: o texto puro sai errado.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { abrirNavegador } from './navegador.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const [PDFS, PDFJS, ...SO] = process.argv.slice(2);
const FONTES = JSON.parse(fs.readFileSync(path.join(RAIZ, 'scripts/enem-pdf/fontes.json'), 'utf8'));
const SAIDA = path.join(RAIZ, 'dados/questoes-enem');

// ---------- gabarito ----------
export function lerGabarito(arquivo) {
    return gabaritoDoTexto(execFileSync('pdftotext', ['-layout', '-enc', 'UTF-8', arquivo, '-']).toString('utf8'));
}
// Texto do gabarito -> { número: letra } (anulada vira null).
export function gabaritoDoTexto(t) {
    const g = {};
    for (const linha of t.split(/\r?\n/)) for (const m of linha.matchAll(/(?:^|\s)(\d{1,3})\s+([A-E]|ANULAD[OA]|Anulad[oa]|\*)(?=\s|$)/g)) {
        const n = +m[1];
        if (n >= 1 && n <= 180 && !(n in g)) g[n] = /^[A-E]$/.test(m[2]) ? m[2] : null;
    }
    return g;
}

// ---------- geometria da página ----------
const mediana = v => { const s = [...v].sort((a, b) => a - b); return s.length ? s[s.length >> 1] : 0; };
const sobrepoe = (a0, a1, b0, b1) => Math.min(a1, b1) - Math.max(a0, b0);

const SOBRE = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '+': '⁺', '-': '⁻', '−': '⁻', '=': '⁼', '(': '⁽', ')': '⁾', n: 'ⁿ', a: 'ᵃ', b: 'ᵇ', c: 'ᶜ', d: 'ᵈ', e: 'ᵉ', f: 'ᶠ', g: 'ᵍ', h: 'ʰ', i: 'ⁱ', j: 'ʲ', k: 'ᵏ', l: 'ˡ', m: 'ᵐ', o: 'ᵒ', p: 'ᵖ', r: 'ʳ', s: 'ˢ', t: 'ᵗ', u: 'ᵘ', v: 'ᵛ', w: 'ʷ', x: 'ˣ', y: 'ʸ', z: 'ᶻ' };
const SOB = { 0: '₀', 1: '₁', 2: '₂', 3: '₃', 4: '₄', 5: '₅', 6: '₆', 7: '₇', 8: '₈', 9: '₉', '+': '₊', '-': '₋', '−': '₋', '=': '₌', '(': '₍', ')': '₎', n: 'ₙ', a: 'ₐ', e: 'ₑ', h: 'ₕ', i: 'ᵢ', j: 'ⱼ', k: 'ₖ', l: 'ₗ', m: 'ₘ', o: 'ₒ', p: 'ₚ', r: 'ᵣ', s: 'ₛ', t: 'ₜ', u: 'ᵤ', v: 'ᵥ', x: 'ₓ' };
function linhasDe(itens) {
    const ord = [...itens].sort((a, b) => (a.y + a.h / 2) - (b.y + b.h / 2) || a.x - b.x), grupos = [];
    const corpo = mediana(itens.map(i => i.h)), grande = i => i.h >= 0.75 * corpo;
    // Faixa "de verdade" da linha: só as letras de tamanho normal (índice e expoente não esticam a linha).
    const nucleo = g => { const b = g.itens.filter(grande), u = b.length ? b : g.itens; return [Math.min(...u.map(i => i.y)), Math.max(...u.map(i => i.y + i.h)), Math.min(...u.map(i => i.h))]; };
    for (const it of ord) {
        // Junta na linha com maior sobreposição (índices e expoentes pequenos entram com menos sobreposição).
        const nota = g => { const [a, b, h] = g.n; return sobrepoe(a, b, it.y, it.y + it.h) / Math.min(it.h, h); }, minimo = grande(it) ? 0.5 : 0.3;
        const g = !it.r && grupos.filter(g => !g.r && nota(g) >= minimo).sort((a, b) => nota(b) - nota(a))[0];
        if (g) { g.itens.push(it); g.n = nucleo(g); }
        else { const g = { itens: [it], r: it.r }; g.n = nucleo(g); grupos.push(g); }
    }
    // Letra de alternativa seguida de um vão grande (rótulo de figura na mesma altura): a letra fica sozinha.
    for (const g of [...grupos]) {
        g.itens.sort((a, b) => a.x - b.x);
        const [l, prox] = g.itens;
        if (prox && /^[A-E]$/.test(l.s.trim()) && prox.x - (l.x + l.w) > 3 * l.h) {
            grupos.push({ itens: g.itens.slice(1), r: g.r }); g.itens = [l];
        }
    }
    return grupos.map(g => {
        g.itens.sort((a, b) => a.x - b.x);
        g.y0 = Math.min(...g.itens.map(i => i.y)); g.y1 = Math.max(...g.itens.map(i => i.y + i.h));
        // Expoente ou índice simples (m³, H₂O, 10⁻³): vira caractere Unicode; o resto da linha continua texto.
        const hMax = [...g.itens].sort((a, b) => b.s.length - a.s.length)[0].h, normais = g.itens.filter(i => Math.abs(i.h - hMax) < 0.15 * hMax); // altura do texto comum (a letra da alternativa é maior)
        const meioY = mediana(normais.map(i => i.y + i.h / 2));
        for (const it of g.itens) {
            it.s2 = null;
            if (g.r || it.h >= 0.85 * hMax || !it.s.trim() || it.s.trim().length > 4 || ![...it.s.trim()].every(c => c in (it.y + it.h / 2 < meioY ? SOBRE : SOB))) continue;
            if (g.itens.some(o => o !== it && sobrepoe(o.x, o.x + o.w, it.x, it.x + it.w) > 1 && o.h < 0.85 * hMax)) continue; // empilhados: fração
            const sobe = meioY - (it.y + it.h / 2);
            if (sobe > 0.5 && it.y + it.h < meioY + 0.3 * hMax) it.s2 = [...it.s.trim()].map(c => SOBRE[c] || c).join('');
            else if (sobe < -0.5 && it.y > meioY - 0.3 * hMax) it.s2 = [...it.s.trim()].map(c => SOB[c] || c).join('');
        }
        let texto = '';
        g.itens.forEach((it, i) => { const ant = g.itens[i - 1], s = it.s2 ?? it.s; texto += ant && !it.s2 && (it.e || it.x - (ant.x + ant.w) > 0.18 * it.h) ? ' ' + s : s; });
        g.texto = texto.replace(/\s+/g, ' ').replace(/ ([,.;:!?)])(?=\s|$)/g, '$1').trim();
        g.x0 = Math.min(...g.itens.map(i => i.x)); g.x1 = Math.max(...g.itens.map(i => i.x + i.w));
        g.h = Math.max(...g.itens.map(i => i.h));
        return g;
    }).sort((a, b) => a.y0 - b.y0);
}

// Caixas de desenho: junta as que se tocam (tabelas, gráficos, ilustrações).
function blocosDeDesenho(caixas) {
    const b = caixas.map(c => ({ x0: c[1], y0: c[2], x1: c[3], y1: c[4], img: c[0] === 'img' }));
    let mudou = true;
    while (mudou) {
        mudou = false;
        for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) {
            const p = b[i], q = b[j];
            if (sobrepoe(p.x0, p.x1, q.x0, q.x1) > -4 && sobrepoe(p.y0, p.y1, q.y0, q.y1) > -4) {
                Object.assign(p, { x0: Math.min(p.x0, q.x0), y0: Math.min(p.y0, q.y0), x1: Math.max(p.x1, q.x1), y1: Math.max(p.y1, q.y1), img: p.img || q.img });
                b.splice(j, 1); mudou = true; j--;
            }
        }
    }
    return b;
}

// Elementos de uma página, na ordem de leitura: em cada faixa, coluna da esquerda e depois a da direita.
// Texto que atravessa as duas colunas (questão em página inteira) forma uma faixa própria (lado 2).
function elementosDaPagina(p, corpoH) {
    const { w: W, h: H } = p, meio = W / 2;
    // Topo: abaixo do cabeçalho da página, mas nunca cortando um "QUESTÃO N" que começa bem no alto.
    const topo = Math.min(0.085 * H, ...p.itens.filter(i => /^QUEST[ÃA]O\s*\d/i.test(i.s) && i.y > 0.04 * H).map(i => i.y - 1));
    // Rodapé: a linha "CADERNO ... | Página N" no fim da página (as provas têm tamanhos diferentes).
    const rodape = p.itens.filter(i => i.y > 0.85 * H && /CADERNO|P[ÁA]GINA\s*\d|\dº\s*DIA/i.test(i.s)).map(i => i.y);
    const base = rodape.length ? Math.min(...rodape) - 1 : 0.945 * H;
    // Sem marca-d'água (texto minúsculo) e sem letras repetidas (algumas provas desenham a letra duas vezes).
    const itens = p.itens.filter((i, k, todos) => i.h >= 3 && !(i.r && i.h > 0.3 * H) && !/(ENEM\s*\d{4}\s*){2,}/.test(i.s) && i.y >= topo && i.y + i.h <= base && i.x < W - 24 && i.x > 12
        && !todos.slice(0, k).some(o => o.s === i.s && Math.abs(o.x - i.x) < 1.5 && Math.abs(o.y - i.y) < 1.5));
    // Faixas de largura total: linhas de texto que atravessam o meio da página (um pedaço cruza o meio,
    // ou as palavras dos dois lados do meio estão coladas, sem o vão entre as colunas).
    const cheias = [];
    const atravessa = [];
    for (const g of linhasDe(itens.filter(i => !i.r))) {
        const v = [...g.itens].sort((a, b) => a.x - b.x);
        const cruza = v.some(i => i.w > 30 && i.x < meio - 3 && i.x + i.w > meio + 3);
        const colado = v.some((a, k) => v[k + 1] && a.x + a.w <= meio + 2 && v[k + 1].x >= meio - 2 && v[k + 1].x - (a.x + a.w) < 5);
        if (cruza || colado) atravessa.push({ x: g.x0, y: g.y0, w: g.x1 - g.x0, h: g.y1 - g.y0 });
    }
    for (const i of atravessa.sort((a, b) => a.y - b.y)) {
        const u = cheias[cheias.length - 1];
        if (u && i.y - u.y1 < 2.2 * i.h) u.y1 = Math.max(u.y1, i.y + i.h); else cheias.push({ y0: i.y, y1: i.y + i.h });
    }
    // Linha curta logo abaixo de uma faixa cheia, começando na margem esquerda: é o fim do mesmo parágrafo.
    const margemEsq = Math.min(...itens.map(i => i.x));
    for (let mudou = true; mudou;) {
        mudou = false;
        for (const i of itens) {
            if (i.r || i.x > margemEsq + 25) continue;
            const c = cheias.find(c => i.y > c.y1 - 1 && i.y - c.y1 < 1.2 * i.h);
            if (c && i.y + i.h > c.y1 + 0.5) { c.y1 = i.y + i.h; mudou = true; }
        }
    }
    // Tabelas e figuras que atravessam o meio também ocupam a largura toda.
    for (const [, x0, y0, x1, y1] of p.imgs) {
        if (y0 < topo || y1 > base || x0 < 12 || x1 > W - 12 || x1 - x0 < 0.4 * W || x1 - x0 > 0.97 * W || y1 - y0 > 0.8 * H || x0 > meio - 10 || x1 < meio + 10) continue;
        cheias.push({ y0, y1 });
    }
    cheias.sort((a, b) => a.y0 - b.y0);
    for (let k = 1; k < cheias.length; k++) if (cheias[k].y0 - cheias[k - 1].y1 < 18) { cheias[k - 1].y1 = Math.max(cheias[k - 1].y1, cheias[k].y1); cheias.splice(k--, 1); }
    const naCheia = (y0, y1) => cheias.some(c => (y0 + y1) / 2 >= c.y0 - 1 && (y0 + y1) / 2 <= c.y1 + 1);
    const cabecalhos = [];
    const margemPag = Math.min(...itens.map(i => i.x)), fimPag = Math.max(...itens.map(i => i.x + i.w));
    const saida = [];
    for (const lado of [0, 1, 2]) {
        const naColuna = it => naCheia(it.y, it.y + it.h) ? lado === 2 : lado === 0 ? it.x + (it.w || 0) / 2 < meio : lado === 1 && it.x + (it.w || 0) / 2 >= meio;
        const linhas = linhasDe(itens.filter(naColuna));
        for (const l of linhas) if (/^QUEST[ÃA]O\s*\d{1,3}\b/i.test(l.texto)) cabecalhos.push(l);
        // Desenhos desta coluna, sem o cabeçalho da página, a linha que separa as colunas e os enfeites do "QUESTÃO".
        const desenhos = p.imgs.filter(c => {
            const [, x0, y0, x1, y1] = c, w = x1 - x0, h = y1 - y0, cx = (x0 + x1) / 2;
            if (y1 < topo || y0 > base || x0 > W - 26 || w > 0.9 * W || h > 0.8 * H) return false;
            if (x0 < 12 || x1 > W - 12 || x1 < margemPag - 2 || x0 > fimPag + 2) return false; // tarja na borda da página, fora da área do texto
            if (naCheia(y0, y1) ? lado !== 2 : lado === 2 || (lado === 0) !== (cx < meio)) return false;
            if (w < 2.5 && h > 0.4 * H) return false; // separador das colunas
            if (w < 4 && Math.abs(cx - meio) < 8) return false; // tracinhos do separador tracejado
            if (cabecalhos.some(c => sobrepoe(y0, y1, c.y0 - 6, c.y1 + 6) > 0 && h < 22)) return false;
            return w * h > 4 || w > 8 || h > 8;
        });
        const blocos = blocosDeDesenho(desenhos).filter(b => (b.x1 - b.x0) * (b.y1 - b.y0) > 600 && b.y1 - b.y0 > 10 && b.x1 - b.x0 > 20);
        // Tabela de linhas finas: os traços horizontais logo abaixo (ou acima) de um desenho, com a mesma largura, fazem parte dele.
        const tracos = desenhos.map(c => ({ x0: c[1], y0: c[2], x1: c[3], y1: c[4] })).filter(t => t.y1 - t.y0 < 3 && t.x1 - t.x0 > 40);
        for (let mudou = true; mudou;) {
            mudou = false;
            for (const b of blocos) for (const t of tracos) {
                if (t.y0 >= b.y0 && t.y1 <= b.y1) continue;
                const larg = Math.min(b.x1 - b.x0, t.x1 - t.x0);
                if (sobrepoe(b.x0, b.x1, t.x0, t.x1) < 0.7 * larg || Math.abs((t.x1 - t.x0) - (b.x1 - b.x0)) > 0.3 * (b.x1 - b.x0)) continue;
                if (t.y0 - b.y1 < 30 && t.y0 > b.y1 - 1 || b.y0 - t.y1 < 30 && t.y1 < b.y0 + 1) { b.y0 = Math.min(b.y0, t.y0); b.y1 = Math.max(b.y1, t.y1); b.x0 = Math.min(b.x0, t.x0); b.x1 = Math.max(b.x1, t.x1); mudou = true; }
            }
        }
        // Textos dentro de um desenho (rótulos, células de tabela) fazem parte da figura.
        // Também os rótulos em volta (eixos, legenda): ao lado do desenho, ou logo acima/abaixo e menores que o texto.
        let livres = [...linhas];
        const margem = linhas.length ? Math.min(...linhas.map(l => l.x0)) : 0;
        const absorve = (b, l) => { Object.assign(b, { x0: Math.min(b.x0, l.x0), x1: Math.max(b.x1, l.x1), y0: Math.min(b.y0, l.y0), y1: Math.max(b.y1, l.y1) }); (b.textos ||= []).push(l.texto); };
        const encaixa = (b, l) => {
            if (/^QUEST[ÃA]O\s*\d/i.test(l.texto)) return false;
            if (/^[A-E]$/.test(l.itens[0].s.trim()) && l.x0 - margem < 8) return false; // letra de alternativa, na margem da coluna
            const cx = (l.x0 + l.x1) / 2, cy = (l.y0 + l.y1) / 2;
            if (cx >= b.x0 - 3 && cx <= b.x1 + 3 && cy >= b.y0 - 3 && cy <= b.y1 + 3) return true;
            if (/^[A-E]$/.test(l.itens[0].s.trim())) return false;
            const dx = Math.max(b.x0 - l.x1, l.x0 - b.x1, 0), dy = Math.max(b.y0 - l.y1, l.y0 - b.y1, 0);
            const pequena = l.h < 0.92 * corpoH, curta = l.x1 - l.x0 < 0.6 * (b.x1 - b.x0);
            if (dy === 0 && dx < 24 && (pequena || curta)) return true;
            if (dx === 0 && dy < 7 && pequena && curta) return true;
            return false;
        };
        for (let mudou = true; mudou;) {
            mudou = false;
            livres = livres.filter(l => { const b = blocos.find(b => encaixa(b, l)); if (b) { absorve(b, l); mudou = true; return false; } return true; });
        }
        // A figura nunca sobe por cima do "QUESTÃO N".
        for (const c of cabecalhos) for (const b of blocos) if (c.y0 >= b.y0 - 2 && c.y1 <= b.y0 + 30 && sobrepoe(b.x0, b.x1, c.x0, c.x1) > 0) b.y0 = c.y1 + 1;
        const el = [
            ...livres.map(l => {
                // Fórmula: itens em alturas diferentes (fração, índice, expoente) ou linha muito alta.
                const meioY = mediana(l.itens.map(i => i.y + i.h / 2)), hMax = l.h;
                const mat = l.itens.some(i => i.ileg) || l.y1 - l.y0 > 1.5 * hMax || l.itens.some(i => !i.s2 && i.h < 0.95 * hMax && Math.abs(i.y + i.h / 2 - meioY) > 1.2) || /[-]/.test(l.texto);
                return { tipo: 'linha', pag: p.n, lado, ...pick(l), mat, pequena: hMax < 0.8 * corpoH, itens: l.itens };
            }),
            ...blocos.map(b => ({ tipo: 'fig', pag: p.n, lado, x0: b.x0, x1: b.x1, y0: b.y0, y1: b.y1, texto: (b.textos || []).join(' ') })),
        ];
        // Alternativa só com figura: a letra fica à esquerda, na altura do meio da figura. A figura vem logo depois da letra.
        for (const fg of el.filter(e => e.tipo === 'fig')) {
            const l = el.find(e => e.tipo === 'linha' && /^[A-E]$/.test(e.itens[0].s.trim()) && e.x0 - margem < 8 && e.x1 <= fg.x0 + 30 && fg.x0 - e.x1 <= 25 && (e.y0 + e.y1) / 2 > fg.y0 && (e.y0 + e.y1) / 2 < fg.y1);
            if (l) { fg.ky = l.y0 + 0.01; fg.da = l; }
        }
        saida.push(...el);
    }
    // Letra sozinha em qualquer ponto (alternativas em grade): liga à figura logo à direita, na mesma altura.
    for (const l of saida.filter(e => e.tipo === 'linha' && /^[A-E]$/.test(e.texto.trim()))) {
        if (saida.some(f => f.da === l)) continue;
        const cy = (l.y0 + l.y1) / 2;
        const fg = saida.filter(f => f.tipo === 'fig' && !f.da && f.x0 - l.x1 >= -3 && f.x0 - l.x1 <= 25 && cy > f.y0 && cy < f.y1).sort((a, b) => a.x0 - b.x0)[0];
        if (fg) fg.da = l;
    }
    // Ordem: faixa (acima de cada parte cheia), depois coluna, depois altura.
    const faixa = e => { const cy = (e.y0 + e.y1) / 2, k = cheias.filter(c => c.y1 + 1 < cy).length; return e.lado === 2 ? 2 * cheias.findIndex(c => cy >= c.y0 - 1 && cy <= c.y1 + 1) + 1 : 2 * k; };
    return saida.map(e => [faixa(e), e]).sort((a, b) => a[0] - b[0] || a[1].lado - b[1].lado || (a[1].ky ?? a[1].y0) - (b[1].ky ?? b[1].y0)).map(x => x[1]);
}
const pick = l => ({ x0: l.x0, x1: l.x1, y0: l.y0, y1: l.y1, texto: l.texto, h: l.h });

// ---------- fontes com códigos deslocados ----------
// Algumas provas trazem fontes cujo texto sai "deslocado" (ex.: "FRQVWUXomR" = "construção"; o espaço vira o código 3).
// Letras comuns: código + 29; acentuadas: ordem da tabela Mac Roman. Fonte que nem assim vira português fica marcada ilegível.
const MAC = 'ÄÅÇÉÑÖÜáàâäãåçéèêëíìîïñóòôöõúùûü';
export function desdeslocar(s) {
    return [...s].map(c => {
        const k = c.charCodeAt(0);
        if (c === '¿') return 'fi';
        if (c === 'À') return 'fl';
        if (k === 32) return c; // espaço de verdade continua espaço
        if (k < 98) return String.fromCharCode(k + 29);
        if (k < 98 + MAC.length) return MAC[k - 98];
        return c;
    }).join('');
}
const COMUNS = new Set('de da do das dos que a o e as os em um uma para com por na no se é não ao mais como'.split(' '));
export const pareceTexto = t => { const p = t.toLowerCase().split(/[^a-zà-ú]+/).filter(Boolean); return p.length > 0 && p.filter(x => COMUNS.has(x)).length / p.length > 0.08; };
// Tira os códigos de controle que sobram (de símbolos que já viraram imagem).
const limpo = t => t.replace(/[\u0000-\u001f�]/g, ' ').replace(/\s+/g, ' ').trim();
const estranho = s =>/[\u0000-\u001f�]/.test(s);
export function corrigirFontes(paginas) {
    const porFonte = {};
    for (const p of paginas) for (const i of p.itens) (porFonte[i.fn] ||= []).push(i);
    const ilegiveis = new Set();
    for (const [fn, itens] of Object.entries(porFonte)) {
        const todo = itens.map(i => i.s).join(' ');
        if (!estranho(todo)) continue;
        const novo = itens.map(i => desdeslocar(i.s)).join(' ');
        if (pareceTexto(novo) && !estranho(novo)) for (const i of itens) i.s = desdeslocar(i.s);
        else { ilegiveis.add(fn); for (const i of itens) i.ileg = true; } // símbolos: a linha vira imagem
    }
    return ilegiveis;
}

// ---------- questões ----------
function separarQuestoes(paginas) {
    const corpoH = mediana(paginas.flatMap(p => p.itens.map(i => i.h)));
    const todos = paginas.flatMap(p => elementosDaPagina(p, corpoH));
    const questoes = [];
    let atual = null;
    for (const e of todos) {
        const m = e.tipo === 'linha' && e.texto.match(/^QUEST[ÃA]O\s*(\d{1,3})\b/i);
        if (m) { atual = { n: +m[1], el: [] }; questoes.push(atual); continue; }
        if (atual) atual.el.push(e);
    }
    return { questoes, corpoH };
}

// Margem esquerda de cada coluna da questão (para achar as letras A–E).
function alternativas(q) {
    const marca = e => e.tipo === 'linha' && /^[A-E]$/.test(e.itens[0].s.trim()) && e.itens[1] && (e.itens[1].x - (e.itens[0].x + e.itens[0].w) > 3 || (e.itens[0].fn !== e.itens[1].fn && e.itens[1].x - (e.itens[0].x + e.itens[0].w) > 1));
    const idx = [];
    let procura = 4;
    for (let i = q.el.length - 1; i >= 0 && procura >= 0; i--) if (marca(q.el[i]) && q.el[i].itens[0].s.trim() === 'ABCDE'[procura]) { idx[procura] = i; procura--; }
    // Alternativas só com figura: a letra fica sozinha na linha.
    if (procura >= 0) {
        idx.length = 0; procura = 4;
        const soLetra = e => e.tipo === 'linha' && /^[A-E]$/.test(e.texto.trim());
        for (let i = q.el.length - 1; i >= 0 && procura >= 0; i--) if ((marca(q.el[i]) || soLetra(q.el[i])) && q.el[i].texto.trim()[0] === 'ABCDE'[procura]) { idx[procura] = i; procura--; }
    }
    return procura < 0 ? idx : null;
}

async function montar(nav, fonte, gab, pdfArq) {
    const paginas = await nav.abrir(pdfArq);
    const ilegiveis = corrigirFontes(paginas);
    const { questoes, corpoH } = separarQuestoes(paginas);
    const pastaImg = path.join(SAIDA, 'img', fonte.id);
    fs.mkdirSync(pastaImg, { recursive: true });
    const faixas = Object.entries(fonte.areas);
    const saida = {}, problemas = [];
    const recortes = []; // feitos em ordem de página (o navegador guarda só a página atual)
    for (const q of questoes) {
        const area = faixas.find(([, [a, b]]) => q.n >= a && q.n <= b)?.[0];
        if (!area) continue;
        // Muita linha ilegível (fonte quebrada no PDF): a questão fica de fora; poucas (símbolos) viram imagem.
        const linhasQ = q.el.filter(e => e.tipo === 'linha');
        if (linhasQ.filter(e => e.itens.some(i => ilegiveis.has(i.fn))).length > 0.2 * linhasQ.length) { problemas.push(`${q.n}: texto ilegível no PDF`); continue; }
        // Alternativas que são só figuras, em grade: põe na ordem A, figura A, B, figura B...
        const ligadas = 'ABCDE'.split('').map(L => q.el.filter(f => f.tipo === 'fig' && f.da && f.da.texto.trim() === L && q.el.includes(f.da)).pop());
        if (ligadas.every(Boolean)) {
            const fora = new Set(ligadas.flatMap(f => [f, f.da]));
            q.el = [...q.el.filter(e => !fora.has(e)), ...ligadas.flatMap(f => [f.da, f])];
        }
        if (process.env.QDEBUG && +process.env.QDEBUG === q.n) for (const e of q.el) console.log(e.da ? "→" + e.da.texto : "", e.tipo, e.pag, e.lado, Math.round(e.x0), Math.round(e.y0), Math.round(e.x1), Math.round(e.y1), e.mat ? "MAT" : "", JSON.stringify(e.texto).slice(0, 90));
        const alt = alternativas(q);
        if (!alt) { problemas.push(`${q.n}: alternativas não encontradas`); continue; }
        // A última alternativa termina no primeiro salto grande, troca de coluna ou de página.
        let fim = alt[4] + 1;
        while (fim < q.el.length) { const a = q.el[fim - 1], b = q.el[fim]; if (b.pag !== a.pag || b.lado !== a.lado || b.y0 - a.y1 > 22) break; fim++; }
        // Pedaços de fórmula (frações empilhadas: o numerador fica acima da letra) vão para a letra mais próxima na vertical.
        const letras = alt.map(i => q.el[i]), dono = new Map(), meioDe = e => (e.y0 + e.y1) / 2;
        for (let j = Math.max(0, alt[0] - 4); j < fim; j++) {
            const e = q.el[j];
            if (letras.includes(e) || !e.mat) continue;
            const cand = letras.map((l, k) => [k, l]).filter(([, l]) => l.pag === e.pag && l.lado === e.lado);
            if (!cand.length) continue;
            const [k, l] = cand.sort((a, b) => Math.abs(meioDe(a[1]) - meioDe(e)) - Math.abs(meioDe(b[1]) - meioDe(e)))[0];
            if (j < alt[0] && (k !== 0 || Math.abs(meioDe(l) - meioDe(e)) > 14)) continue; // do enunciado, só o que está colado na letra A
            dono.set(e, k);
        }
        // Desenho de fórmula que atravessa a altura de várias letras: corta no meio entre as letras, um pedaço para cada.
        for (let j = alt[0]; j < fim; j++) {
            const e = q.el[j];
            if (e.tipo !== 'fig' || e.da || dono.has(e)) continue;
            const dentro = letras.map((l, k) => [k, l]).filter(([, l]) => l.pag === e.pag && l.lado === e.lado && meioDe(l) > e.y0 && meioDe(l) < e.y1);
            if (!dentro.length) continue;
            // Cada letra fica com o pedaço entre o corte de cima (com a letra anterior) e o de baixo (com a seguinte).
            const daColuna = letras.filter(l => l.pag === e.pag && l.lado === e.lado).sort((a, b) => a.y0 - b.y0);
            dono.set(e, -1);
            for (const [k, l] of dentro) {
                const n = daColuna.indexOf(l), ant = daColuna[n - 1], prox = daColuna[n + 1];
                const cima = ant && e.y0 < ant.y1 ? corte(paginas[e.pag - 1], e.x0, e.x1, ant.y1, l.y0) : e.y0;
                const baixo = prox && e.y1 > prox.y0 ? corte(paginas[e.pag - 1], e.x0, e.x1, l.y1, prox.y0) : e.y1;
                dono.set({ tipo: 'fig', pag: e.pag, lado: e.lado, x0: e.x0, x1: e.x1, y0: Math.max(e.y0, cima), y1: Math.min(e.y1, baixo), texto: e.texto }, k);
            }
        }
        const blocos = q.el.slice(0, alt[0]).filter(e => !dono.has(e));
        // Vão normal entre linhas do mesmo parágrafo (as provas antigas têm entrelinha maior).
        const vaos = q.el.slice(1).map((e, i) => [q.el[i], e]).filter(([a, b]) => a.tipo === "linha" && b.tipo === "linha" && a.pag === b.pag && a.lado === b.lado && !a.mat && !b.mat).map(([a, b]) => b.y0 - a.y1).filter(v => v >= -1 && v < 12);
        const vao = vaos.length ? Math.max(0, mediana(vaos)) : 2;
        const k = { n: 0 };
        const img = (pag, x0, y0, x1, y1) => { const nome = `${q.n}-${++k.n}.webp`; recortes.push({ pag, x0: Math.max(0, x0 - 2), y0: Math.max(0, y0 - 2), x1: x1 + 2, y1: y1 + 2, arq: path.join(pastaImg, nome) }); return `dados/questoes-enem/img/${fonte.id}/${nome}`; };
        // Enunciado em markdown: parágrafos, figuras e linhas de fórmula como imagem.
        const partes = [];
        let par = null, ant = null;
        const larguraColuna = paginas[0].w / 2 - 40, larguraPagina = paginas[0].w - 60;
        for (const e of blocos) {
            if (e.tipo === 'fig' || e.mat) {
                par = null;
                const ultimo = partes[partes.length - 1];
                // Linhas de fórmula seguidas viram uma imagem só.
                if (e.mat && ultimo?.mat && ultimo.pag === e.pag && ultimo.lado === e.lado && e.y0 - ultimo.y1 < 8) { Object.assign(ultimo, { y1: e.y1, x0: Math.min(ultimo.x0, e.x0), x1: Math.max(ultimo.x1, e.x1), texto: ultimo.texto + ' ' + e.texto }); }
                else partes.push({ tipo: 'img', mat: !!e.mat, pag: e.pag, lado: e.lado, x0: e.x0, x1: e.mat ? e.x0 + Math.max(e.x1 - e.x0, 20) : e.x1, y0: e.y0, y1: e.y1, texto: e.texto });
                ant = e; continue;
            }
            const fimDeParagrafo = ant && ant.tipo === 'linha' && /[.?!:]$/.test(ant.texto) && e.pag === ant.pag && e.lado === ant.lado && e.y0 - ant.y1 > vao + 0.2 * e.h;
            const novo = fimDeParagrafo || !par || !ant || (e.lado === 2) !== (ant.lado === 2) || ant.tipo !== 'linha' || ant.mat || e.pequena !== ant.pequena || (e.pag === ant.pag && e.lado === ant.lado && e.y0 - ant.y1 > vao + 0.4 * e.h) || recuoNovo(e, ant, par, blocos);
            if (novo) { par = { tipo: 'p', pequena: e.pequena, linhas: [] }; partes.push(par); }
            par.linhas.push(e.texto); ant = e;
        }
        const md = partes.map(pt => {
            if (pt.tipo === 'img') { const src = img(pt.pag, pt.mat ? Math.max(0, pt.x0 - 1) : pt.x0, pt.y0, pt.mat ? pt.x0 + Math.min((pt.lado === 2 ? larguraPagina : larguraColuna) + 20, pt.x1 - pt.x0 + 4) : pt.x1, pt.y1); return `![${pt.mat ? 'fórmula' : 'figura'}](${src})`; }
            const t = pt.linhas.reduce((s, l) => !s ? l : /-$/.test(s) && /^[a-zà-ú]/.test(l) ? s + l : s + ' ' + l, '').replace(/\*/g, '∗');
            return pt.pequena ? `*${t}*` : t;
        }).join('\n\n');
        // Alternativas: texto; se tiver fórmula ou figura, a alternativa inteira vira imagem.
        const alts = alt.map((ini, i) => {
            const ate = i < 4 ? alt[i + 1] : fim, letra = 'ABCDE'[i];
            const els = [q.el[ini], ...[...new Set([...q.el.slice(ini + 1, ate).filter(e => !dono.has(e)), ...[...dono].filter(([, k]) => k === i).map(([e]) => e)])].sort((a, b) => a.y0 - b.y0)];
            const primeira = els[0], l0 = primeira.itens[0], depoisDaLetra = Math.min(l0.x + l0.w + 2, primeira.itens.length > 1 ? primeira.itens[1].x : 1e9, ...els.slice(1).filter(e => e.pag === primeira.pag && e.lado === primeira.lado).map(e => e.x0));
            const texto = els.map((e, j) => j === 0 ? e.texto.replace(/^[A-E]\s*/, '') : e.texto).join(' ').replace(/\s+/g, ' ').trim();
            const complexa = els.some(e => e.tipo === 'fig' || e.mat) || !texto;
            if (!complexa) return { letra, texto, imagem: '' };
            const mesma = els.filter(e => e.pag === primeira.pag && e.lado === primeira.lado);
            const soFiguras = primeira.itens.length === 1 && mesma.length > 1, x0 = soFiguras ? Math.max(l0.x + l0.w + 3, Math.min(...mesma.slice(1).map(e => e.x0)) - 1) : Math.max(depoisDaLetra - 1, l0.x + l0.w + 1), x1 = Math.max(...mesma.map(e => e.x1)), y0 = Math.min(...mesma.map(e => e.y0)), y1 = Math.max(...mesma.map(e => e.y1));
            return { letra, texto: limpo(texto), imagem: img(primeira.pag, x0, y0, x1, y1) };
        });
        const correta = gab ? 'ABCDE'.indexOf(gab[q.n] || '') : -1;
        if (gab && correta < 0) problemas.push(`${q.n}: ${q.n in gab ? 'anulada' : 'sem gabarito'}`);
        const textoTodo = [md.replace(/!\[[^\]]*\]\([^)]*\)/g, ' '), ...partes.filter(p => p.texto).map(p => p.texto), ...alts.map(a => a.texto)].join(' ');
        saida[q.n] = { n: q.n, area, contexto: md, alternativas: alts, correta, anulada: correta < 0,
            // Trechos da página original, para conferir com a prova.
            trechos: trechosDe(q.el.slice(0, fim)), textoBusca: limpo(textoTodo).slice(0, 4000) };
    }
    // Recorta tudo, página por página.
    recortes.sort((a, b) => a.pag - b.pag);
    for (const r of recortes) fs.writeFileSync(r.arq, Buffer.from(await nav.recortar(r.pag, r.x0, r.y0, r.x1, r.y1), 'base64'));
    return { questoes: saida, problemas, paginas: paginas.length };
}
// Recuo: linha que entra mais que a anterior começa parágrafo (menos na continuação de um item com marcador);
// item com marcador (•) sempre começa; e a linha que volta à margem depois de um item também.
const bala = t => /^[•●▪◦–-]\s/.test(t);
function recuoNovo(e, ant, par, blocos) {
    if (bala(e.texto)) return true;
    const emItem = par && bala(par.linhas[0]);
    if (e.pag !== ant.pag || e.lado !== ant.lado) return !e.pequena && !emItem && e.x0 - minX(blocos, e) > 6;
    if (emItem) return e.x0 < ant.x0 - 6;
    // Citação alinhada à direita: as linhas terminam no mesmo ponto e começam em lugares diferentes.
    const m = minX(blocos, e);
    if (Math.abs(e.x1 - ant.x1) < 3 && ant.x0 - m > 20 && e.x0 - m > 20) return false;
    return !e.pequena && e.x0 - ant.x0 > 6;
}
// Altura entre ya e yb onde menos coisas (texto e traços) passam: é ali que uma fórmula termina e a outra começa.
function corte(p, x0, x1, ya, yb) {
    const coisas = [...p.itens.map(i => [i.x, i.y, i.x + i.w, i.y + i.h]), ...p.imgs.map(c => c.slice(1))].filter(([a, , b]) => b > x0 && a < x1);
    let melhor = (ya + yb) / 2, menor = Infinity;
    for (let y = ya; y <= yb; y += 0.5) {
        const n = coisas.filter(([, a, , b]) => a < y && b > y).length, d = Math.abs(y - (ya + yb) / 2);
        if (n < menor || (n === menor && d < Math.abs(melhor - (ya + yb) / 2))) { menor = n; melhor = y; }
    }
    return melhor;
}
const minX = (blocos, e) => Math.min(...blocos.filter(b => b.tipo === 'linha' && b.pag === e.pag && b.lado === e.lado).map(b => b.x0));
function trechosDe(els) {
    const t = [];
    for (const e of els) {
        const u = t[t.length - 1];
        if (u && u.pag === e.pag && u.lado === e.lado) { u.y0 = Math.min(u.y0, e.y0); u.y1 = Math.max(u.y1, e.y1); u.x0 = Math.min(u.x0, e.x0); u.x1 = Math.max(u.x1, e.x1); }
        else t.push({ pag: e.pag, lado: e.lado, x0: e.x0, x1: e.x1, y0: e.y0, y1: e.y1 });
    }
    return t.map(u => [u.pag, ...[u.x0, u.y0, u.x1, u.y1].map(v => Math.round(v))]);
}

// ---------- principal ----------
if (process.argv[1] === fileURLToPath(import.meta.url)) {
    fs.mkdirSync(SAIDA, { recursive: true });
    const nav = await abrirNavegador({ pastas: { '/pdf/': PDFS, '/pdfjs/': PDFJS } });
    try {
        for (const f of FONTES.filter(f => !SO.length || SO.includes(f.id))) {
            const gab = lerGabarito(path.join(PDFS, f.gabaritoArquivo));
            fs.rmSync(path.join(SAIDA, 'img', f.id), { recursive: true, force: true });
            const r = await montar(nav, f, gab, f.arquivo);
            const lista = Object.values(r.questoes);
            const esperado = Object.values(f.areas).reduce((s, [a, b]) => s + b - a + 1, 0);
            if (!lista.length) { fs.rmSync(path.join(SAIDA, `${f.id}.json`), { force: true }); fs.rmSync(path.join(SAIDA, "img", f.id), { recursive: true, force: true }); console.log(f.id.padEnd(22), "nenhuma questão legível", r.problemas.length ? r.problemas[0] : ""); continue; }
            fs.writeFileSync(path.join(SAIDA, `${f.id}.json`), JSON.stringify({ id: f.id, ano: f.ano, aplicacao: f.aplicacao, prova: f.prova, gabarito: f.gabarito, questoes: lista }));
            console.log(f.id.padEnd(22), `${lista.length}/${esperado}`, 'pág', r.paginas, r.problemas.length ? 'problemas: ' + r.problemas.join('; ') : '');
        }
    } finally { nav.fechar(); setTimeout(() => process.exit(), 1500); }
}
