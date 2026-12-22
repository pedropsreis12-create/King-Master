// Cadernos de revisão em arquivo (cadernos/<materia>/<conteudo>/<assunto>.md).
// Uso:
//   node scripts/cadernos.mjs procurar <palavras>   -> mostra os assuntos do checklist que combinam, com o id e o caminho do arquivo
//   node scripts/cadernos.mjs caminho <id>          -> caminho do arquivo do assunto (ex.: mat-03.2)
//   node scripts/cadernos.mjs indice                -> refaz cadernos/indice.json a partir dos .md
//   node scripts/cadernos.mjs conferir              -> confere tudo (o mesmo que o teste automático)
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
await import(pathToFileURL(path.join(RAIZ, 'checklist-data.js')).href);
await import(pathToFileURL(path.join(RAIZ, 'checklist-core.js')).href);
await import(pathToFileURL(path.join(RAIZ, 'cadernos-core.js')).href);
const Check = globalThis.KingChecklistCore, C = globalThis.KingCadernosCore;
const PASTA = path.join(RAIZ, 'cadernos');

/* Todos os assuntos do checklist: id -> { materia, conteudo, assunto, caminho } */
export function assuntos() {
    const mapa = new Map();
    for (const materia of Check.parse(globalThis.KingChecklistText)) for (const conteudo of materia.contents) {
        mapa.set(conteudo.base, { id: conteudo.base, materia: materia.name, conteudo: conteudo.name, assunto: '', caminho: `cadernos/${C.slug(materia.name)}/${C.slug(conteudo.name)}/_conteudo.md` });
        for (const item of conteudo.items) mapa.set(item.id, { id: item.id, materia: materia.name, conteudo: conteudo.name, assunto: item.nome, caminho: `cadernos/${C.slug(materia.name)}/${C.slug(conteudo.name)}/${C.slug(item.nome)}.md` });
    }
    return mapa;
}

export function arquivosMd(pasta = PASTA) {
    if (!fs.existsSync(pasta)) return [];
    return fs.readdirSync(pasta, { withFileTypes: true }).flatMap(e => e.isDirectory() ? (e.name === 'img' ? [] : arquivosMd(path.join(pasta, e.name))) : e.name.endsWith('.md') ? [path.join(pasta, e.name)] : []);
}
const relativo = f => path.relative(RAIZ, f).split(path.sep).join('/');

/* Imagens citadas no Markdown: ![texto](cadernos/img/arquivo.webp) */
export const imagensDe = texto => [...String(texto).matchAll(/!\[[^\]]*\]\(\s*([^)\s]+)[^)]*\)/g)].map(m => m[1]).filter(src => !/^(nimg:|data:|https:)/.test(src));

/* Confere tudo e devolve a lista de problemas (vazia = tudo certo). */
export function conferir() {
    const lista = assuntos(), problemas = [];
    const indicePath = path.join(PASTA, 'indice.json');
    let indice = { cadernos: [] };
    try { indice = JSON.parse(fs.readFileSync(indicePath, 'utf8')); } catch { problemas.push('cadernos/indice.json não existe ou não é JSON válido'); }
    const noIndice = new Map((indice.cadernos || []).map(c => [c.arquivo, c]));
    const vistos = new Set();
    for (const f of arquivosMd()) {
        const rel = relativo(f), texto = fs.readFileSync(f, 'utf8'), { meta } = C.lerArquivo(texto), a = lista.get(meta.assunto);
        if (!/^cadernos\/[a-z0-9-]+\/[a-z0-9-]+\/[a-z0-9_-]+\.md$/.test(rel)) problemas.push(`${rel}: o nome precisa ser minúsculo, sem acento e com hífens (cadernos/materia/conteudo/assunto.md)`);
        if (!meta.assunto) problemas.push(`${rel}: falta o cabeçalho "assunto: <id do checklist>"`);
        else if (!a) problemas.push(`${rel}: o assunto "${meta.assunto}" não existe no checklist`);
        else if (a.caminho !== rel) problemas.push(`${rel}: para o assunto ${meta.assunto} o caminho certo é ${a.caminho}`);
        if (meta.assunto && vistos.has(meta.assunto)) problemas.push(`${rel}: já existe outro caderno para o assunto ${meta.assunto}`);
        vistos.add(meta.assunto);
        const linha = noIndice.get(rel);
        if (!linha) problemas.push(`${rel}: não está em cadernos/indice.json (rode: node scripts/cadernos.mjs indice)`);
        else if (linha.assunto !== meta.assunto) problemas.push(`${rel}: no índice o assunto está diferente (${linha.assunto})`);
        for (const src of imagensDe(texto)) {
            if (!/^cadernos\/img\/[\w.-]+\.(webp|png|jpe?g|svg)$/i.test(src)) { problemas.push(`${rel}: imagem fora de cadernos/img/: ${src}`); continue; }
            const img = path.join(RAIZ, src);
            if (!fs.existsSync(img)) problemas.push(`${rel}: a imagem ${src} não existe`);
            else if (fs.statSync(img).size > C.MAX_IMAGEM) problemas.push(`${rel}: a imagem ${src} passa de 300 KB`);
        }
    }
    for (const c of indice.cadernos || []) if (!fs.existsSync(path.join(RAIZ, c.arquivo || '-'))) problemas.push(`indice.json cita ${c.arquivo}, que não existe`);
    return [...problemas, ...conferirCartoes(new Set([...noIndice.values()].map(c => c.assunto)))];
}

/* Flashcards prontos (cadernos/flashcards.json): { v: 1, cartoes: { "mat-01.8": [["frente", "verso"], ...] } }.
   A posição na lista é o id do cartão: só acrescente no fim, nunca tire nem troque de lugar. */
export function conferirCartoes(comCaderno, texto = fs.readFileSync(path.join(PASTA, 'flashcards.json'), 'utf8')) {
    const problemas = [];
    let cartoes;
    try { cartoes = JSON.parse(texto).cartoes; } catch { return ['cadernos/flashcards.json não é JSON válido']; }
    for (const [assunto, lista] of Object.entries(cartoes || {})) {
        if (!comCaderno.has(assunto)) problemas.push(`flashcards.json: ${assunto} não tem caderno`);
        const frentes = new Set();
        lista.forEach((par, i) => {
            const onde = `flashcards.json: ${assunto}, cartão ${i + 1}`;
            if (!Array.isArray(par) || par.length !== 2 || par.some(t => typeof t !== 'string' || !t.trim())) return problemas.push(`${onde}: precisa de frente e verso`);
            if (par[0].length > 400 || par[1].length > 800) problemas.push(`${onde}: texto grande demais`);
            if (frentes.has(C.key(par[0]))) problemas.push(`${onde}: frente repetida`);
            frentes.add(C.key(par[0]));
        });
    }
    return problemas;
}

/* Refaz o índice: mantém a data de quem não mudou. */
export function refazerIndice(hoje = new Date().toISOString().slice(0, 10)) {
    const lista = assuntos(), indicePath = path.join(PASTA, 'indice.json');
    let antigo = { cadernos: [] };
    try { antigo = JSON.parse(fs.readFileSync(indicePath, 'utf8')); } catch { /* índice novo */ }
    const antes = new Map((antigo.cadernos || []).map(c => [c.arquivo, c]));
    const cadernos = arquivosMd().map(f => {
        const rel = relativo(f), texto = fs.readFileSync(f, 'utf8'), { meta, secoes } = C.lerArquivo(texto), a = lista.get(meta.assunto) || {};
        const tamanho = Buffer.byteLength(texto), velho = antes.get(rel);
        const mudou = !velho || velho.tamanho !== tamanho || velho.secoes !== secoes.length;
        return { assunto: meta.assunto || '', arquivo: rel, titulo: meta.titulo || a.assunto || a.conteudo || '', materia: a.materia || '', conteudo: a.conteudo || '', secoes: secoes.length, tamanho, atualizadoEm: mudou ? hoje : velho.atualizadoEm };
    }).sort((x, y) => x.arquivo.localeCompare(y.arquivo));
    fs.mkdirSync(PASTA, { recursive: true });
    fs.writeFileSync(indicePath, `${JSON.stringify({ v: 1, cadernos }, null, 2)}\n`);
    return cadernos;
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const [cmd, ...resto] = process.argv.slice(2), termo = resto.join(' ');
    if (cmd === 'procurar') {
        const k = C.key(termo).split(/\s+/).filter(Boolean);
        const achados = [...assuntos().values()].filter(a => k.every(p => C.key(`${a.materia} ${a.conteudo} ${a.assunto}`).includes(p)));
        console.log(achados.length ? achados.slice(0, 30).map(a => `${a.id}\t${a.materia} > ${a.conteudo}${a.assunto ? ` > ${a.assunto}` : ''}\n\t${a.caminho}`).join('\n') : 'Nada encontrado. Tente outras palavras.');
    } else if (cmd === 'caminho') {
        const a = assuntos().get(termo);
        console.log(a ? a.caminho : `O id ${termo} não existe no checklist.`);
        if (!a) process.exitCode = 1;
    } else if (cmd === 'indice') {
        console.log(`indice.json com ${refazerIndice().length} caderno(s).`);
    } else if (cmd === 'conferir') {
        const p = conferir();
        console.log(p.length ? p.join('\n') : 'Cadernos conferidos: tudo certo.');
        if (p.length) process.exitCode = 1;
    } else console.log('Use: procurar <palavras> | caminho <id> | indice | conferir');
}
