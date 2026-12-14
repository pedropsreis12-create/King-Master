// Liga as questões tiradas dos PDFs do INEP (dados/questoes-enem) ao índice do banco (dados/questoes), como fonte 3.
// Uso: node scripts/enem-pdf/indice.mjs   (troca só as linhas da fonte 3; as outras fontes ficam como estão)
// Também é usado por scripts/indice-questoes.mjs quando o índice inteiro é refeito.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const FONTE_PDF = 3;
const PADRAO = { natureza: 'biologia', matematica: 'matematica' };

// Assuntos conferidos lendo cada questão de Ciências da Natureza e de Matemática (dez/2026): "fonte:ref" -> "disc.tema.sub".
// A classificação por palavras errava muito; o que está aqui sempre vale mais do que ela.
const lerCorrecoes = area => JSON.parse(fs.readFileSync(path.join(RAIZ, 'scripts', `correcoes-${area}.json`), 'utf8'));
export const CORRECOES_NATUREZA = lerCorrecoes('natureza');
export const CORRECOES_MATEMATICA = lerCorrecoes('matematica');
const CORRECOES = { ...CORRECOES_NATUREZA, ...CORRECOES_MATEMATICA };
export function corrigir(fonte, ref, disc, sub) {
    const certo = CORRECOES[`${fonte}:${ref}`];
    if (!certo) return [disc, sub];
    const ponto = certo.indexOf('.');
    return [certo.slice(0, ponto), certo.slice(ponto + 1)];
}

// Uma linha do índice por questão: [disc, ref, sub, ano, img]. Anuladas e questões sem gabarito ficam de fora.
export function linhasDasProvas(A, pasta = path.join(RAIZ, 'dados', 'questoes-enem')) {
    const linhas = [];
    for (const arq of fs.readdirSync(pasta).filter(f => f.endsWith('.json')).sort()) {
        const prova = JSON.parse(fs.readFileSync(path.join(pasta, arq), 'utf8'));
        for (const q of prova.questoes || []) {
            if (q.anulada || !(q.correta >= 0) || !PADRAO[q.area]) continue;
            const texto = q.textoBusca || `${q.contexto} ${q.alternativas.map(a => a.texto).join(' ')}`;
            const r = A.disciplina(texto, A.discDaArea(q.area));
            // Mesma regra do ENEM da api.enem.dev: em Matemática uma pista basta.
            const disc = r.pontos >= 2 || (q.area === 'matematica' && r.pontos >= 1) ? r.disc : PADRAO[q.area];
            const img = /!\[/.test(q.contexto) || q.alternativas.some(a => a.imagem);
            const ref = `${prova.id}:${q.n}`;
            const [certa, sub] = corrigir(FONTE_PDF, ref, disc, A.subtemaCompleto(disc, texto, undefined, {}));
            linhas.push([certa, ref, sub, prova.ano, img]);
        }
    }
    return linhas;
}

// Atualiza os arquivos do índice no lugar: tira a fonte 3 antiga, põe a nova e refaz o resumo.
async function atualizar() {
    await import(pathToFileURL(path.join(RAIZ, 'questoes-assuntos.js')).href);
    const A = globalThis.KingQuestoesAssuntos;
    const SAIDA = path.join(RAIZ, 'dados', 'questoes');
    const porDisc = {};
    for (const l of linhasDasProvas(A)) (porDisc[l[0]] ||= []).push(l);
    const resumo = JSON.parse(fs.readFileSync(path.join(SAIDA, 'resumo.json'), 'utf8'));
    for (const disc of Object.keys(resumo.total)) {
        const arq = path.join(SAIDA, `${disc}.json`);
        const d = JSON.parse(fs.readFileSync(arq, 'utf8'));
        d.q = d.q.filter(l => l[0] !== FONTE_PDF);
        let p = d.provas.indexOf('ENEM');
        if ((porDisc[disc] || []).length && p < 0) { d.provas.push('ENEM'); p = d.provas.length - 1; }
        for (const [, ref, sub, ano, img] of porDisc[disc] || []) d.q.push([FONTE_PDF, ref, sub, 0, p, ano, img ? 1 : 0]);
        d.q.sort((a, b) => a[5] - b[5] || a[0] - b[0] || String(a[1]).localeCompare(String(b[1]), 'pt', { numeric: true }));
        fs.writeFileSync(arq, JSON.stringify(d));
        resumo.total[disc] = d.q.length;
    }
    resumo.geradoEm = new Date().toISOString().slice(0, 10);
    fs.writeFileSync(path.join(SAIDA, 'resumo.json'), JSON.stringify(resumo));
    console.log('questões dos PDFs por matéria', Object.fromEntries(Object.entries(porDisc).map(([k, v]) => [k, v.length])));
}
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) await atualizar();
