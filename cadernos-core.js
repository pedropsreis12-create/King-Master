/* Caderno de Revisão: dados, versões, destaques, Markdown e fontes para a IA. Sem tela.
   Guardado em appData.cadernosRevisao (vai para a nuvem junto com o resto). Imagens ficam fora, como as fotos das revisões.
   Um caderno por assunto do checklist (Matéria > Conteúdo > Assunto). Os cadernos escritos pelo Claude ficam em cadernos/*.md. */
(function (root, factory) { const api = factory(); if (typeof module !== 'undefined' && module.exports) module.exports = api; root.KingCadernosCore = api; })(typeof globalThis !== 'undefined' ? globalThis : this, () => {
    const STATUS = { rascunho: 'Rascunho', revisado: 'Revisado' };
    const CORES = { amarelo: ['Amarelo', '#f6df9b'], verde: ['Verde', '#bce8cd'], azul: ['Azul', '#c6e1f5'], rosa: ['Rosa', '#f4cddd'] };
    const MAX_VERSOES = 10, MAX_TEXTO = 60000, MAX_IMAGEM = 300 * 1024;
    const key = text => String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR').trim();
    const slug = text => key(text).replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 80) || 'sem-nome';
    const esc = text => String(text ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const lista = value => Array.isArray(value) ? value : [];

    /* ---------- dados ---------- */
    function ensure(data) {
        if (!data.cadernosRevisao || typeof data.cadernosRevisao !== 'object' || Array.isArray(data.cadernosRevisao)) data.cadernosRevisao = {};
        const box = data.cadernosRevisao;
        for (const campo of ['notas', 'versoes', 'destaques', 'anotacoes']) if (!Array.isArray(box[campo])) box[campo] = [];
        return box;
    }
    const nota = (data, id) => ensure(data).notas.find(item => item.id === id) || null;
    // Assunto do checklist: o id pronto (ex.: fis-03.2) vale em qualquer conta; assunto criado pelo aluno usa o conteúdo junto.
    const chave = ({ topicId = '', itemId = '' }) => itemId ? String(itemId) : `conteudo:${topicId}`;
    const doAssunto = (data, alvo) => ensure(data).notas.filter(item => String(item.topicId) === String(alvo.topicId) && (!alvo.itemId || String(item.itemId || '') === String(alvo.itemId)));
    function limpar(campos) {
        const saida = {};
        if ('titulo' in campos) saida.titulo = String(campos.titulo || '').replace(/\s+/g, ' ').trim().slice(0, 120);
        if ('texto' in campos) saida.texto = String(campos.texto || '').replace(/\r\n/g, '\n').trim().slice(0, MAX_TEXTO);
        if ('fonte' in campos) saida.fonte = String(campos.fonte || '').replace(/\s+/g, ' ').trim().slice(0, 200);
        if ('status' in campos) saida.status = STATUS[campos.status] ? campos.status : 'rascunho';
        if ('relacionados' in campos) saida.relacionados = [...new Set(lista(campos.relacionados).map(String))].filter(Boolean).slice(0, 20);
        return saida;
    }
    function criar(data, { subjectId, topicId, itemId = '', titulo = '', texto = '', fonte = '', status = 'rascunho' }, { now = Date.now(), makeId } = {}) {
        if (subjectId === undefined || topicId === undefined || !String(topicId)) throw new Error('Escolha matéria, conteúdo e assunto.');
        const box = ensure(data);
        const existente = box.notas.find(item => String(item.topicId) === String(topicId) && String(item.itemId || '') === String(itemId || ''));
        if (existente) return existente;
        const item = { id: makeId ? makeId('caderno') : `caderno-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`, subjectId: String(subjectId), topicId: String(topicId), itemId: String(itemId || ''),
            titulo: '', texto: '', fonte: '', status: 'rascunho', revisadoEm: [], relacionados: [], criadoEm: now, atualizadoEm: now, ...limpar({ titulo, texto, fonte, status }) };
        if (!item.titulo) item.titulo = 'Caderno';
        box.notas.push(item);
        guardarVersao(box, item, now);
        return item;
    }
    /* Cada salvamento guarda uma versão; ficam as 10 últimas de cada caderno. */
    function guardarVersao(box, item, now) {
        box.versoes.push({ id: `versao-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`, notaId: item.id, em: now, titulo: item.titulo, texto: item.texto, fonte: item.fonte, status: item.status });
        const minhas = box.versoes.filter(v => v.notaId === item.id).sort((a, b) => b.em - a.em);
        const sobra = new Set(minhas.slice(MAX_VERSOES).map(v => v.id));
        if (sobra.size) box.versoes = box.versoes.filter(v => !sobra.has(v.id));
    }
    /* Salvamento automático: na mesma sessão de escrita (sessao) e dentro da janela (ms), atualiza a última versão
       em vez de criar outra. Assim as 10 versões guardam sessões diferentes, não cada pausa. */
    function salvar(data, id, campos, now = Date.now(), { sessao = '', janela = 0 } = {}) {
        const box = ensure(data), item = nota(data, id);
        if (!item) throw new Error('Caderno não encontrado.');
        const novo = limpar(campos);
        if ('titulo' in novo && !novo.titulo) delete novo.titulo;
        const mudou = Object.keys(novo).some(k => JSON.stringify(item[k]) !== JSON.stringify(novo[k]));
        if (!mudou) return { item, versao: false };
        Object.assign(item, novo, { atualizadoEm: now });
        const ultima = sessao && janela ? versoes(data, id)[0] : null;
        if (ultima && ultima.sessao === sessao && now - (ultima.inicio || ultima.em) < janela) {
            Object.assign(ultima, { em: now, titulo: item.titulo, texto: item.texto, fonte: item.fonte, status: item.status });
            return { item, versao: false };
        }
        guardarVersao(box, item, now);
        if (sessao) Object.assign(versoes(data, id)[0], { sessao, inicio: now });
        return { item, versao: true };
    }
    const versoes = (data, id) => ensure(data).versoes.filter(v => v.notaId === id).sort((a, b) => b.em - a.em);
    function restaurar(data, notaId, versaoId, now = Date.now()) {
        const versao = ensure(data).versoes.find(v => v.id === versaoId && v.notaId === notaId);
        if (!versao) throw new Error('Versão não encontrada.');
        // Restaurar também vira uma versão nova: a atual nunca se perde.
        return salvar(data, notaId, { titulo: versao.titulo, texto: versao.texto, fonte: versao.fonte, status: versao.status }, now).item;
    }
    function apagar(data, id) {
        const box = ensure(data), item = nota(data, id);
        if (!item) return null;
        const copia = { nota: item, versoes: box.versoes.filter(v => v.notaId === id), destaques: box.destaques.filter(d => d.alvo === `nota:${id}`), tinta: (box.tinta || []).filter(t => t.alvo === `nota:${id}`) };
        box.notas = box.notas.filter(n => n.id !== id);
        box.versoes = box.versoes.filter(v => v.notaId !== id);
        box.destaques = box.destaques.filter(d => d.alvo !== `nota:${id}`);
        if (Array.isArray(box.tinta)) box.tinta = box.tinta.filter(t => t.alvo !== `nota:${id}`);
        for (const outro of box.notas) outro.relacionados = lista(outro.relacionados).filter(x => x !== id);
        return copia;
    }
    function revisei(data, id, dia) {
        const item = nota(data, id);
        if (!item) return null;
        item.revisadoEm = [...new Set([...lista(item.revisadoEm), String(dia).slice(0, 10)])].sort().slice(-60);
        return item;
    }

    /* ---------- destaques (marca-texto) e anotações por seção ----------
       alvo: "nota:<id>" para o texto do aluno, "arq:<assunto>#<seção>" para o arquivo do caderno. */
    const corDe = cor => CORES[cor] ? cor : 'amarelo';
    const inicio = (d, texto) => texto.slice(d.offset, d.offset + d.quote.length) === d.quote ? d.offset : texto.indexOf(d.quote);
    const destaques = (data, alvo) => ensure(data).destaques.filter(d => d.alvo === alvo && !d.apagado);
    function destacar(data, { alvo, quote, offset, cor, ctx = '' }, now = Date.now()) {
        const texto = String(quote || '').trim();
        if (!alvo || !texto || texto.length > 1500) return null;
        const item = { id: `destaque-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`, alvo: String(alvo), quote: texto, offset: Math.max(0, Number(offset) || 0), cor: corDe(cor), em: now };
        const frase = String(ctx || '').replace(/\s+/g, ' ').trim().slice(0, 400);
        if (frase) item.ctx = frase; // frase em volta: vira a frente do flashcard de lacuna
        ensure(data).destaques.push(item);
        return item;
    }
    /* Borracha: apaga os destaques que tocam o trecho [de, ate) do texto do alvo. */
    function apagarDestaques(data, alvo, texto, de, ate) {
        const box = ensure(data), tocam = destaques(data, alvo).filter(d => !d.soNota && (s => s >= 0 && s < ate && s + d.quote.length > de)(inicio(d, texto)));
        // Com nota, a nota fica (vira papelzinho); sem nota, o destaque sai.
        for (const d of tocam) if (d.nota) d.soNota = true;
        const saem = new Set(tocam.filter(d => !d.nota).map(d => d.id));
        box.destaques = box.destaques.filter(d => !saem.has(d.id));
        return tocam.length;
    }
    /* Onde cada destaque está no texto, para pintar. */
    const faixas = (data, alvo, texto) => destaques(data, alvo).map(d => ({ id: d.id, cor: d.cor, de: inicio(d, texto), ate: inicio(d, texto) + d.quote.length, nota: d.nota || '', soNota: !!d.soNota })).filter(f => f.de >= 0);

    /* ---------- nota presa ao destaque (estilo Kindle) ----------
       A nota mora no próprio destaque (d.nota), não na seção. soNota: só o papelzinho, sem cor
       (é o que sobra quando a nota não tem marca-texto, como as anotações antigas por seção). */
    const destaquePorId = (data, id) => ensure(data).destaques.find(d => d.id === id && !d.apagado) || null;
    /* O destaque que já cobre o trecho [de, ate): reaproveitado por "Anotar" e por trocar a cor. */
    function destaqueEm(data, alvo, texto, de, ate) {
        const dentro = faixas(data, alvo, texto).filter(f => !f.soNota && f.de <= de && f.ate >= ate);
        return dentro.length ? destaquePorId(data, dentro.sort((a, b) => (a.ate - a.de) - (b.ate - b.de))[0].id) : null;
    }
    function notaDoDestaque(data, id, texto, now = Date.now()) {
        const d = destaquePorId(data, id);
        if (!d) return null;
        const limpo = String(texto || '').trim().slice(0, 4000);
        if (limpo) { d.nota = limpo; d.notaEm = now; return d; }
        delete d.nota; delete d.notaEm;
        // Sem nota e sem cor, não sobra nada para mostrar.
        if (d.soNota) { apagarDestaque(data, id); return null; }
        return d;
    }
    /* Trocar a cor mantém a nota. */
    function corDoDestaque(data, id, cor) {
        const d = destaquePorId(data, id);
        if (!d) return null;
        d.cor = corDe(cor); delete d.soNota;
        return d;
    }
    /* Tirar só a cor: com nota, o destaque vira papelzinho; sem nota, sai. */
    function tirarCor(data, id) {
        const d = destaquePorId(data, id);
        if (!d) return null;
        if (!d.nota) { apagarDestaque(data, id); return null; }
        d.soNota = true;
        return d;
    }
    function apagarDestaque(data, id) {
        const box = ensure(data), antes = box.destaques.length;
        box.destaques = box.destaques.filter(d => d.id !== id);
        return antes - box.destaques.length;
    }
    /* Nota presa a um trecho, sem cor (papelzinho). id fixo deixa a nuvem juntar a mesma nota vinda de dois aparelhos. */
    function prenderNota(data, { id, alvo, quote, offset = 0, texto }, now = Date.now()) {
        const trecho = String(quote || '').trim().slice(0, 1500), limpo = String(texto || '').trim().slice(0, 4000);
        if (!alvo || !trecho || !limpo) return null;
        const box = ensure(data), velho = id && box.destaques.find(d => d.id === id);
        if (velho) { if (!String(velho.nota || '').includes(limpo)) velho.nota = velho.nota ? `${velho.nota}\n\n${limpo}`.slice(0, 4000) : limpo; velho.notaEm = now; return velho; }
        const item = { id: id || `destaque-${now.toString(36)}-${Math.random().toString(36).slice(2, 6)}`, alvo: String(alvo), quote: trecho, offset: Math.max(0, Number(offset) || 0), cor: 'amarelo', soNota: true, nota: limpo, notaEm: now, em: now };
        box.destaques.push(item);
        return item;
    }
    /* Anotação antiga da seção vira nota presa ao primeiro parágrafo dela (uma vez só; a anotação sai). */
    function migrarAnotacao(data, alvo, { quote, offset = 0 } = {}, now = Date.now()) {
        const texto = anotacao(data, alvo);
        if (!texto || !String(quote || '').trim()) return null;
        const d = prenderNota(data, { id: `destaque-anot-${alvo}`, alvo, quote, offset, texto }, now);
        if (d) ensure(data).anotacoes = ensure(data).anotacoes.filter(a => a.alvo !== alvo);
        return d;
    }
    /* Painel "Minhas marcações": os destaques do caderno (alvos exatos ou prefixo terminado em "#"), por cor e "só com nota". */
    function marcacoes(data, alvos, { cor = '', soComNota = false } = {}) {
        const dele = d => alvos.some(p => p && (d.alvo === p || (p.endsWith('#') && d.alvo.startsWith(p))));
        return ensure(data).destaques.filter(d => !d.apagado && dele(d) && (!cor || (!d.soNota && d.cor === cor)) && (!soComNota || d.nota)).sort((a, b) => (a.em || 0) - (b.em || 0));
    }
    function anotar(data, alvo, texto, now = Date.now()) {
        const box = ensure(data), limpo = String(texto || '').trim().slice(0, 4000);
        box.anotacoes = box.anotacoes.filter(a => a.alvo !== alvo);
        // O id fixo por alvo deixa a nuvem juntar a mesma anotação vinda de dois aparelhos.
        if (limpo) box.anotacoes.push({ id: `anot:${alvo}`, alvo: String(alvo), texto: limpo, em: now });
        return limpo;
    }
    const anotacao = (data, alvo) => ensure(data).anotacoes.find(a => a.alvo === alvo)?.texto || '';

    /* ---------- blocos especiais (guardados como "> [!tipo] Título") ----------
       [nome, ícone Phosphor]. chave + notas lado a lado formam a página Cornell. */
    const BLOCOS = {
        enem: ['Atenção ENEM', 'target'], exemplo: ['Exemplo resolvido', 'check-circle'], pegadinha: ['Pegadinha', 'warning'],
        formula: ['Fórmula-chave', 'star'], resumo: ['Resumo', 'bookmark-simple'], chave: ['Perguntas-chave', 'question'],
        notas: ['Anotações', 'pencil-line'], revisao: ['Perguntas de revisão', 'arrows-clockwise'], ia: ['Feito pela IA', 'sparkle']
    };
    const MODELO = ['> [!chave] Perguntas-chave', '> - ', '', '> [!notas] Anotações', '> ', '', '> [!resumo] Resumo em até 5 linhas', '> ', '', '> [!revisao] Perguntas de revisão', '> 1. '].join('\n');
    function blocoHtml(tipo, titulo = '', corpo = '<p><br></p>') {
        const t = BLOCOS[tipo] ? tipo : 'resumo', [nome, icone] = BLOCOS[t], rotulo = String(titulo || '').trim() || nome;
        // O título e o "×" são desenhados pelo CSS (attr): não entram no texto do caderno, nos destaques nem nas frases dos flashcards.
        return `<aside class="cad-bloco b-${t}" data-bloco="${t}" data-titulo="${esc(rotulo)}"><header contenteditable="false"><span data-ph="${icone}" aria-hidden="true"></span><b data-rotulo="${esc(rotulo)}"></b>${t === 'ia' ? '<small data-rotulo="confira antes de usar"></small>' : ''}${t === 'chave' ? '<button type="button" class="cad-cornell-x" data-cornell-x aria-label="Recolher ou abrir as perguntas" title="Recolher ou abrir as perguntas"></button>' : ''}<button type="button" class="cad-bloco-x" data-bloco-x aria-label="Tirar este bloco" title="Tirar este bloco"></button></header><div class="cad-bloco-corpo">${corpo || '<p><br></p>'}</div></aside>`;
    }
    const papel = valor => ['liso', 'pautado', 'quadriculado'].includes(valor) ? valor : 'liso';

    /* ---------- Markdown -> HTML (sempre escapado) ---------- */
    // Imagens aceitas: as do repositório (cadernos/img), as do aluno guardadas na nuvem (nimg:<id>) e data: de imagem.
    const urlImagem = u => /^cadernos\/img\/[\w\-./]+\.(webp|png|jpe?g|svg)$/i.test(u) && !u.includes('..') ? u : /^nimg:[\w-]{4,90}$/.test(u) ? u : /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(u) ? u : '';
    const urlLink = u => /^https:\/\/[^\s"'<>]+$/.test(u) ? u : '';
    /* [[chave|Título]]: ligação entre cadernos (a chave é a do assunto: item@conteúdo). */
    const LINK_CADERNO = /\[\[([^|\]\n]{1,120})\|([^\]\n]{1,160})\]\]/g;
    const ligacoesDe = texto => [...String(texto || '').matchAll(LINK_CADERNO)].map(m => ({ chave: m[1].trim(), titulo: m[2].trim() }));
    /* Cadernos que citam este (para o "Citado em" no fim da página). */
    const citadoEm = (data, chaveAlvo) => ensure(data).notas.filter(n => ligacoesDe(n.texto).some(l => l.chave === String(chaveAlvo)));
    const chaveDaNota = n => `${chave({ topicId: n.topicId, itemId: n.itemId })}@${n.topicId}`;
    function inline(texto) {
        // Fórmulas ficam como estão para o KaTeX ($...$, $$...$$, \(...\)); só o resto vira negrito, itálico e código.
        const guardados = [], ligacoes = [];
        let t = String(texto).replace(LINK_CADERNO, (_, ch, rot) => { ligacoes.push([ch.trim(), rot.trim()]); return `\u0001${ligacoes.length - 1}\u0001`; });
        t = t.replace(/(\$\$[^$]+\$\$|\$[^$\n]+\$|\\\([^]*?\\\))/g, m => { guardados.push(m); return `\u0000${guardados.length - 1}\u0000`; });
        t = esc(t);
        t = t.replace(/`([^`]+)`/g, '<code>$1</code>');
        t = t.replace(/!\[([^\]]*)\]\(([^)\s]+)\)/g, (_, alt, u) => { const url = urlImagem(u.replace(/&amp;/g, '&')); if (!url) return ''; return url.startsWith('nimg:') ? `<img data-nimg="${esc(url.slice(5))}" alt="${alt}">` : `<img src="${esc(url)}" alt="${alt}" loading="lazy">`; });
        t = t.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, (_, rotulo, u) => { const url = urlLink(u.replace(/&amp;/g, '&')); return url ? `<a href="${esc(url)}" target="_blank" rel="noopener">${rotulo}</a>` : rotulo; });
        t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/__([^_]+)__/g, '<strong>$1</strong>');
        t = t.replace(/(^|[^*\w])\*([^*\n]+)\*/g, '$1<em>$2</em>').replace(/(^|[^_\w])_([^_\n]+)_(?!\w)/g, '$1<em>$2</em>');
        t = t.replace(/~~([^~]+)~~/g, '<s>$1</s>');
        t = t.replace(/\u0000(\d+)\u0000/g, (_, i) => esc(guardados[Number(i)]));
        // Ligação para outro caderno: chip que não se edita por dentro (apaga inteiro).
        return t.replace(/\u0001(\d+)\u0001/g, (_, i) => { const [ch, rot] = ligacoes[Number(i)]; return `<a class="cad-link" data-link="${esc(ch)}" href="#" contenteditable="false">${esc(rot)}</a>`; });
    }
    // A barra dentro de [[chave|Título]] não separa célula.
    const celulas = linha => linha.trim().replace(/^\||\|$/g, '').split(/\|(?![^[]*\]\])/).map(c => c.trim());
    /* Títulos ganham id (para o sumário). Devolve { html, titulos }. */
    function render(md, { prefixo = 'cad' } = {}) {
        const linhas = String(md || '').replace(/\r\n/g, '\n').split('\n'), html = [], titulos = [], ids = {};
        let i = 0;
        const lista = (ordenada, nivel) => {
            const itens = [];
            while (i < linhas.length) {
                const m = linhas[i].match(/^(\s*)([-*+]|\d+[.)])(?:\s+(.*))?$/);
                if (!m) break;
                const recuo = Math.floor(m[1].replace(/\t/g, '  ').length / 2);
                if (recuo < nivel) break;
                if (recuo > nivel) { const sub = lista(/\d/.test(m[2]), recuo); itens[itens.length - 1] = (itens[itens.length - 1] || '<li>') .replace(/<\/li>$/, `${sub}</li>`); continue; }
                const marca = (m[3] || '').match(/^\[( |x)\]\s+(.*)$/i);
                itens.push(`<li>${marca ? `<input type="checkbox" disabled${marca[1] !== ' ' ? ' checked' : ''}> ${inline(marca[2])}` : inline(m[3] || '') || '<br>'}</li>`);
                i++;
            }
            return `<${ordenada ? 'ol' : 'ul'}>${itens.join('')}</${ordenada ? 'ol' : 'ul'}>`;
        };
        while (i < linhas.length) {
            const linha = linhas[i];
            if (!linha.trim()) { i++; continue; }
            const titulo = linha.match(/^(#{1,4})\s+(.+?)\s*#*\s*$/);
            if (titulo) {
                const nivel = titulo[1].length, texto = titulo[2], base = `${prefixo}-${slug(texto)}`;
                ids[base] = (ids[base] || 0) + 1;
                const id = ids[base] > 1 ? `${base}-${ids[base]}` : base;
                titulos.push({ nivel, texto: texto.replace(/[*_`$\\]/g, ''), id });
                html.push(`<h${nivel} id="${esc(id)}">${inline(texto)}</h${nivel}>`); i++; continue;
            }
            if (/^\s*(---|\*\*\*|___)\s*$/.test(linha)) { html.push('<hr>'); i++; continue; }
            const umaLinha = linha.match(/^\s*\$\$([^$]+)\$\$\s*$/);
            if (umaLinha) { html.push(`<div class="cad-formula">$$${esc(umaLinha[1].trim())}$$</div>`); i++; continue; }
            if (/^\s*\$\$\s*$/.test(linha)) { // bloco de fórmula
                const bloco = []; i++;
                while (i < linhas.length && !/^\s*\$\$\s*$/.test(linhas[i])) bloco.push(linhas[i++]);
                i++; html.push(`<div class="cad-formula">$$${esc(bloco.join('\n'))}$$</div>`); continue;
            }
            if (/^```/.test(linha)) {
                const bloco = []; i++;
                while (i < linhas.length && !/^```/.test(linhas[i])) bloco.push(linhas[i++]);
                i++; html.push(`<pre><code>${esc(bloco.join('\n'))}</code></pre>`); continue;
            }
            if (/^\s*>/.test(linha)) {
                const bloco = [];
                while (i < linhas.length && /^\s*>/.test(linhas[i])) bloco.push(linhas[i++].replace(/^\s*>\s?/, ''));
                const especial = bloco[0].match(/^\[!(\w+)\]\s*(.*)$/);
                if (especial && BLOCOS[especial[1].toLowerCase()]) {
                    const tipo = especial[1].toLowerCase(), dentro = render(bloco.slice(1).join('\n'), { prefixo });
                    titulos.push(...dentro.titulos);
                    const aside = blocoHtml(tipo, especial[2], dentro.html);
                    // Perguntas-chave logo antes das Anotações: as duas colunas do Cornell.
                    if (tipo === 'notas' && /^<aside class="cad-bloco b-chave"/.test(html[html.length - 1] || '')) html.push(`<div class="cad-cornell">${html.pop()}${aside}</div>`);
                    else html.push(aside);
                    continue;
                }
                html.push(`<blockquote>${render(bloco.join('\n'), { prefixo }).html}</blockquote>`); continue;
            }
            if (/^\s*\|/.test(linha) && /^\s*\|?\s*:?-{2,}/.test(linhas[i + 1] || '')) {
                const cab = celulas(linha); i += 2;
                const corpo = [];
                while (i < linhas.length && /^\s*\|/.test(linhas[i])) corpo.push(celulas(linhas[i++]));
                html.push(`<div class="cad-tabela"><table><thead><tr>${cab.map(c => `<th>${inline(c)}</th>`).join('')}</tr></thead><tbody>${corpo.map(l => `<tr>${cab.map((_, k) => `<td>${inline(l[k] || '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`);
                continue;
            }
            const item = linha.match(/^(\s*)([-*+]|\d+[.)])(\s+|$)/);
            if (item) { html.push(lista(/\d/.test(item[2]), Math.floor(item[1].length / 2))); continue; }
            const paragrafo = [];
            while (i < linhas.length && linhas[i].trim() && !/^(#{1,4}\s|\s*>|```|\s*\|.*\|\s*$|\s*([-*+]|\d+[.)])(\s+|$)|\s*\$\$\s*$|\s*(---|\*\*\*)\s*$)/.test(linhas[i])) paragrafo.push(linhas[i++]);
            if (!paragrafo.length) { paragrafo.push(linhas[i++]); }
            const so = paragrafo.join('\n').trim();
            html.push(/^!\[[^\]]*\]\([^)]+\)$/.test(so) ? `<figure>${inline(so)}</figure>` : `<p>${paragrafo.map(inline).join('<br>')}</p>`);
        }
        return { html: html.join('\n'), titulos };
    }
    /* Sumário: os títulos, na ordem. */
    const sumario = md => render(md).titulos;
    /* Arquivo do caderno: tira o cabeçalho (--- ... ---) e separa em seções pelos títulos "## ". */
    function lerArquivo(texto) {
        const bruto = String(texto || '').replace(/\r\n/g, '\n');
        const cab = bruto.match(/^---\n([\s\S]*?)\n---\n?/);
        const meta = {};
        if (cab) for (const l of cab[1].split('\n')) { const m = l.match(/^(\w+):\s*(.*)$/); if (m) meta[m[1]] = m[2].trim(); }
        const corpo = cab ? bruto.slice(cab[0].length) : bruto;
        const secoes = [], vistos = {};
        let atual = { titulo: '', linhas: [] };
        for (const l of corpo.split('\n')) {
            const m = l.match(/^##\s+(.+)$/);
            if (m) { if (atual.titulo || atual.linhas.join('').trim()) secoes.push(atual); atual = { titulo: m[1].trim(), linhas: [l] }; }
            else atual.linhas.push(l);
        }
        if (atual.titulo || atual.linhas.join('').trim()) secoes.push(atual);
        return { meta, corpo, secoes: secoes.map(s => { const base = slug(s.titulo || 'inicio'); vistos[base] = (vistos[base] || 0) + 1; return { id: vistos[base] > 1 ? `${base}-${vistos[base]}` : base, titulo: s.titulo, texto: s.linhas.join('\n').trim() }; }) };
    }

    /* ---------- HTML do editor -> Markdown ----------
       Recebe um nó do DOM (ou algo com nodeType, tagName, childNodes, textContent, getAttribute). */
    function paraMarkdown(raiz) {
        const filhos = n => Array.from(n.childNodes || []);
        const txt = n => String(n.textContent || '').replace(/ /g, ' ');
        const emLinha = n => filhos(n).map(no).join('');
        function celula(n) { return emLinha(n).replace(/\|/g, '\\|').replace(/\n+/g, ' ').trim(); }
        function lista(n, nivel) {
            const ordenada = n.tagName === 'OL';
            return filhos(n).filter(f => f.tagName === 'LI').map((li, k) => {
                const sub = filhos(li).filter(f => ['UL', 'OL'].includes(f.tagName)).map(f => lista(f, nivel + 1)).join('');
                const texto = filhos(li).filter(f => !['UL', 'OL'].includes(f.tagName)).map(no).join('').replace(/\n+/g, ' ').trim();
                return `${'  '.repeat(nivel)}${ordenada ? `${k + 1}.` : '-'} ${texto}\n${sub}`;
            }).join('');
        }
        function no(n) {
            if (n.nodeType === 3) return txt(n).replace(/\s+/g, ' ');
            if (n.nodeType !== 1) return '';
            const tag = n.tagName;
            if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'FORM', 'INPUT', 'BUTTON', 'TEMPLATE'].includes(tag)) return '';
            // Fórmula já desenhada pelo KaTeX: volta para o código LaTeX original.
            if (n.getAttribute?.('data-tex')) return tag === 'DIV' ? `\n\n${n.getAttribute('data-tex')}\n\n` : n.getAttribute('data-tex');
            // Peças da tela que não são texto (barras, menus, desenhos da caneta).
            if (n.hasAttribute?.('data-skip')) return '';
            // Bloco especial: "> [!tipo] Título" + o corpo citado; o cabeçalho (ícone, botão) não é texto.
            if (tag === 'ASIDE' && n.getAttribute?.('data-bloco')) {
                const tipo = BLOCOS[n.getAttribute('data-bloco')] ? n.getAttribute('data-bloco') : 'resumo', titulo = String(n.getAttribute('data-titulo') || '').replace(/\s+/g, ' ').trim() || BLOCOS[tipo][0];
                const corpo = filhos(n).find(f => f.nodeType === 1 && /cad-bloco-corpo/.test(f.getAttribute?.('class') || ''));
                const md = corpo ? paraMarkdown(corpo) : '';
                return `\n\n> [!${tipo}] ${titulo}\n${md ? md.split('\n').map(l => `> ${l}`.trimEnd()).join('\n') : '>'}\n\n`;
            }
            if (tag === 'HEADER' && n.getAttribute?.('contenteditable') === 'false') return '';
            if (/^H[1-6]$/.test(tag)) return `\n\n${'#'.repeat(Math.min(4, Number(tag[1])))} ${emLinha(n).trim()}\n\n`;
            if (tag === 'P' || tag === 'DIV' || tag === 'SECTION' || tag === 'ARTICLE' || tag === 'FIGURE') { const t = filhos(n).map(no).join('').trim(); return t ? `\n\n${t}\n\n` : ''; }
            if (tag === 'BR') return '\n';
            if (tag === 'STRONG' || tag === 'B') { const t = emLinha(n).trim(); return t ? `**${t}**` : ''; }
            if (tag === 'EM' || tag === 'I') { const t = emLinha(n).trim(); return t ? `*${t}*` : ''; }
            if (tag === 'S' || tag === 'DEL' || tag === 'STRIKE') { const t = emLinha(n).trim(); return t ? `~~${t}~~` : ''; }
            if (tag === 'CODE') return n.parentNode?.tagName === 'PRE' ? txt(n) : `\`${txt(n)}\``;
            if (tag === 'PRE') return `\n\n\`\`\`\n${txt(n).replace(/\n$/, '')}\n\`\`\`\n\n`;
            if (tag === 'BLOCKQUOTE') return `\n\n${paraMarkdown(n).split('\n').map(l => `> ${l}`).join('\n')}\n\n`;
            if (tag === 'HR') return '\n\n---\n\n';
            if (tag === 'UL' || tag === 'OL') return `\n\n${lista(n, 0)}\n`;
            if (tag === 'LI') return `\n- ${emLinha(n).trim()}\n`;
            if (tag === 'A' && n.getAttribute?.('data-link')) { const t = (n.textContent || '').replace(/[\]|\n]/g, ' ').trim(); return `[[${n.getAttribute('data-link')}|${t || 'caderno'}]]`; }
            if (tag === 'A') { const href = urlLink(n.getAttribute?.('href') || ''); const t = emLinha(n).trim(); return href && t ? `[${t}](${href})` : t; }
            if (tag === 'IMG') {
                const nimg = n.getAttribute?.('data-nimg'), src = nimg ? `nimg:${nimg}` : urlImagem(n.getAttribute?.('src') || '');
                return src ? `![${String(n.getAttribute?.('alt') || 'imagem').replace(/[\[\]]/g, '').slice(0, 80)}](${src})` : '';
            }
            if (tag === 'TABLE') {
                const linhas = [];
                const coletar = x => filhos(x).forEach(f => { if (f.tagName === 'TR') linhas.push(filhos(f).filter(c => ['TD', 'TH'].includes(c.tagName)).map(celula)); else if (['THEAD', 'TBODY', 'TFOOT'].includes(f.tagName)) coletar(f); });
                coletar(n);
                if (!linhas.length) return '';
                const largura = Math.max(...linhas.map(l => l.length));
                const linha = l => `| ${Array.from({ length: largura }, (_, k) => l[k] || '').join(' | ')} |`;
                return `\n\n${linha(linhas[0])}\n| ${Array(largura).fill('---').join(' | ')} |\n${linhas.slice(1).map(linha).join('\n')}\n\n`;
            }
            return emLinha(n);
        }
        return no({ nodeType: 1, tagName: 'DIV', childNodes: filhos(raiz) }).replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    }

    /* ---------- texto para a IA (só o dos cadernos) ---------- */
    const semImagens = texto => String(texto || '').replace(/!\[[^\]]*\]\([^)]*\)/g, '').replace(/<[^>]+>/g, '');
    /* Sessão do dia: as Perguntas de revisão e as Perguntas-chave do caderno viram as perguntas;
       o resto do caderno (Anotações, Resumo...) é a resposta, que só aparece depois de tentar. */
    function perguntasRevisao(texto) {
        const grupos = { revisao: [], chave: [] }, resposta = [];
        let tipo = null;
        for (const linha of String(texto || '').split(/\r?\n/)) {
            const citado = /^\s*>/.test(linha), dentro = citado ? linha.replace(/^\s*>\s?/, '') : linha;
            const cabeca = citado && dentro.match(/^\[!(\w+)\]/);
            if (cabeca) tipo = cabeca[1].toLowerCase(); else if (!citado) tipo = null;
            if (tipo === 'revisao' || tipo === 'chave') {
                if (cabeca) continue;
                const pergunta = dentro.replace(/^\s*(?:[-*+]|\d+[.)])\s*/, '').trim();
                if (pergunta.replace(/[?\s.]/g, '').length >= 3 && !grupos[tipo].includes(pergunta)) grupos[tipo].push(pergunta.slice(0, 300));
            } else resposta.push(linha);
        }
        const md = resposta.join('\n').trim();
        // Só os títulos dos blocos (o modelo vazio) não contam como resposta.
        const semTitulos = md.replace(/^\s*>\s*\[!\w+\][^\n]*$/gm, '');
        return { perguntas: [...grupos.revisao, ...grupos.chave].slice(0, 12), resposta: temTexto(semTitulos) ? md.slice(0, 8000) : '' };
    }
    /* "Conferir" da revisão: o pedaço do caderno que fala do que a questão cobra.
       textos = [{ titulo, texto }]; busca = enunciado, certa = resposta certa e explicação (vale em dobro). */
    const COMUNS = new Set('sobre entre quando onde como para pela pelo pelas pelos mais menos muito muita esse essa este esta isso isto aquele aquela seus suas dele dela eles elas cada todo toda todos todas outro outra outros outras mesmo mesma qual quais foram eram seria sendo sido pode podem deve devem apenas também ainda assim partir texto questao alternativa correta afirmar seguinte seguintes acordo figura resposta porque porém porem após apos antes depois desde durante segundo conforme'.split(' '));
    const palavras = texto => (String(texto || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z]{4,}/g) || []).filter(p => !COMUNS.has(p)).map(p => p.length > 5 ? p.replace(/(?:coes|cao)$/, 'c').replace(/(?:es|s)$/, '') : p.replace(/s$/, ''));
    function pontosDoCaderno(textos) {
        const pontos = [];
        for (const { titulo = '', texto = '' } of textos || []) {
            let atual = { caderno: titulo, titulo, linhas: [] };
            const fechar = () => { const corpo = atual.linhas.join('\n').trim(); if (temTexto(corpo)) pontos.push({ caderno: atual.caderno, titulo: atual.titulo, texto: corpo }); };
            for (const linha of String(texto).split(/\r?\n/)) {
                const cabeca = linha.match(/^#{1,4}\s+(.+)$/) || linha.match(/^\s*>\s*\[!\w+\]\s*(.*)$/);
                if (cabeca) { fechar(); atual = { caderno: titulo, titulo: (cabeca[1] || '').replace(/[*_#`]/g, '').trim() || atual.titulo, linhas: /^#/.test(linha) ? [] : [linha] }; }
                else atual.linhas.push(linha);
            }
            fechar();
        }
        // Só perguntas não explicam nada: ficam de fora.
        return pontos.filter(ponto => !/^perguntas/i.test(ponto.titulo) && !/^\s*>\s*\[!(?:revisao|chave)\]/i.test(ponto.texto));
    }
    function pontoDoErro(textos, { busca = '', certa = '' } = {}) {
        const pontos = pontosDoCaderno(textos).map(ponto => ({ ...ponto, tem: new Set(palavras(`${ponto.titulo} ${ponto.texto}`)), nome: new Set(palavras(ponto.titulo)) }));
        if (!pontos.length) return null;
        const fracas = new Set(palavras(busca)), fortes = new Set(palavras(certa)), peso = p => Math.log(1 + pontos.length / pontos.filter(ponto => ponto.tem.has(p)).length);
        let melhor = null;
        for (const ponto of pontos) {
            const comuns = [...new Set([...fracas, ...fortes])].filter(p => ponto.tem.has(p));
            // Pouca coisa em comum não é o ponto do erro: melhor dizer que o caderno não fala disso.
            if (comuns.length < (comuns.some(p => fortes.has(p)) ? 2 : 4)) continue;
            const nota = comuns.reduce((n, p) => n + peso(p) * (fortes.has(p) ? 2 : 1) * (ponto.nome.has(p) ? 1.5 : 1), 0) / Math.sqrt(12 + ponto.tem.size);
            if (!melhor || nota > melhor.nota) melhor = { caderno: ponto.caderno, titulo: ponto.titulo, texto: ponto.texto.slice(0, 4000), nota };
        }
        return melhor;
    }
    const temTexto = texto => semImagens(texto).replace(/[#>*_`|\-\s]/g, '').length >= 30;
    function fonteIa(partes, limite = 12000) {
        const usadas = [], vazias = [];
        let texto = '';
        for (const parte of partes) {
            const corpo = semImagens(parte.texto).trim();
            if (!temTexto(parte.texto)) { vazias.push(parte.titulo); continue; }
            const bloco = `### ${parte.titulo}\n${corpo}\n\n`;
            if (texto.length + bloco.length > limite) { if (!usadas.length) { texto = bloco.slice(0, limite); usadas.push(parte.titulo); } break; }
            texto += bloco; usadas.push(parte.titulo);
        }
        return { texto: texto.trim(), usadas, vazias };
    }
    /* Semana (segunda a domingo) ou mês do dia escolhido. */
    function periodo(modo, dia) {
        const [y, m, d] = String(dia).slice(0, 10).split('-').map(Number), iso = x => `${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, '0')}-${String(x.getDate()).padStart(2, '0')}`;
        if (modo === 'mes') return { de: iso(new Date(y, m - 1, 1, 12)), ate: iso(new Date(y, m, 0, 12)) };
        const data = new Date(y, m - 1, d, 12), seg = new Date(data); seg.setDate(d - ((data.getDay() + 6) % 7));
        const dom = new Date(seg); dom.setDate(seg.getDate() + 6);
        return { de: iso(seg), ate: iso(dom) };
    }
    /* Conteúdos e assuntos estudados no período, pelo histórico. */
    function estudados(historico, { de, ate }) {
        const conteudos = new Set(), assuntos = new Set();
        for (const h of lista(historico)) {
            const dia = String(h.dataISO || '').slice(0, 10);
            if (!dia || dia < de || dia > ate || !h.topicId) continue;
            conteudos.add(String(h.topicId));
            if (h.itemId) assuntos.add(String(h.itemId));
        }
        return { conteudos, assuntos };
    }

    /* ---------- árvore do checklist: toda matéria > conteúdo > assunto, com ou sem caderno ----------
       itensDe(topic) devolve os assuntos do conteúdo; indice é um Map assunto -> caderno em arquivo. */
    function arvore(data, { itensDe = t => lista(t.itens), indice = new Map() } = {}) {
        const notas = ensure(data).notas;
        return lista(data.cycleItems).map(subject => {
            const conteudos = lista(subject.topicos).map(topic => {
                const linha = item => {
                    const itemId = item ? String(item.id) : '';
                    const nota = notas.find(n => String(n.topicId) === String(topic.id) && String(n.itemId || '') === itemId) || null;
                    const arquivo = (item ? indice.get(itemId) : topic.base ? indice.get(String(topic.base)) : null) || null;
                    return { subject, topic, item: item || null, nota, arquivo, chave: `${chave({ topicId: topic.id, itemId })}@${topic.id}`, tem: !!(arquivo || (nota && temTexto(nota.texto))) };
                };
                const linhas = [linha(null), ...lista(itensDe(topic)).map(linha)];
                return { topic, linhas, comCaderno: linhas.filter(l => l.tem).length };
            });
            return { subject, conteudos, comCaderno: conteudos.reduce((n, c) => n + c.comCaderno, 0) };
        });
    }
    /* Acha o assunto pela chave, mesmo sem caderno ainda. */
    function porChave(data, alvo, opcoes) {
        for (const m of arvore(data, opcoes)) for (const c of m.conteudos) for (const l of c.linhas) if (l.chave === alvo) return l;
        return null;
    }

    /* ---------- busca no texto de todos os cadernos (sem acento, sem maiúscula) ---------- */
    function normalizado(texto) {
        let saida = ''; const mapa = [];
        const s = String(texto || '');
        for (let i = 0; i < s.length; i++) { const k = key(s[i]) || (/\s/.test(s[i]) ? ' ' : ''); for (const ch of k) { saida += ch; mapa.push(i); } }
        return { saida, mapa };
    }
    /* Trecho em volta da 1ª ocorrência: { antes, achado, depois, vezes } (null se não achou). */
    function trecho(texto, termo, raio = 60) {
        const alvo = key(termo).replace(/\s+/g, ' ');
        if (alvo.length < 2) return null;
        const limpo = String(texto || '').replace(/!\[[^\]]*\]\([^)]*\)/g, ' ').replace(/[#>*_`|~$]/g, ' ').replace(/\s+/g, ' ');
        const { saida, mapa } = normalizado(limpo), achou = saida.indexOf(alvo);
        if (achou < 0) return null;
        const de = mapa[achou], ate = mapa[achou + alvo.length - 1] + 1, ini = Math.max(0, de - raio), fim = Math.min(limpo.length, ate + raio);
        return { antes: (ini > 0 ? '…' : '') + limpo.slice(ini, de).trimStart(), achado: limpo.slice(de, ate), depois: limpo.slice(ate, fim).trimEnd() + (fim < limpo.length ? '…' : ''), vezes: saida.split(alvo).length - 1 };
    }
    /* partes: [{ chave, titulo, texto }] → resultados com o trecho achado; título também conta. */
    function buscar(partes, termo, max = 30) {
        const saida = [];
        for (const p of lista(partes)) {
            const noTitulo = key(p.titulo).includes(key(termo).trim()), t = trecho(p.texto, termo);
            if (!t && !noTitulo) continue;
            saida.push({ ...p, trecho: t, pontos: (t?.vezes || 0) + (noTitulo ? 5 : 0) });
        }
        return saida.sort((a, b) => b.pontos - a.pontos).slice(0, max);
    }

    /* ---------- continuar de onde parei (vai para a nuvem: abre no PC, continua no tablet) ---------- */
    function abriu(data, alvo, now = Date.now()) {
        const box = ensure(data);
        box.recentes = [{ chave: String(alvo), em: now }, ...lista(box.recentes).filter(r => r.chave !== String(alvo))].slice(0, 10);
        return box.recentes;
    }
    const recentes = (data, n = 3) => lista(ensure(data).recentes).slice(0, n);

    /* ---------- migração para o caderno novo: cópia antes e "Desfazer" por 7 dias ---------- */
    const FORMATO = 2, DIAS_DESFAZER = 7;
    /* Tira os blocos do modelo antigo (Perguntas-chave, Anotações, Resumo, Perguntas de revisão) que ficaram VAZIOS.
       Bloco com qualquer coisa escrita fica como está: nada do aluno se perde. */
    const DO_MODELO = new Set(['chave', 'notas', 'resumo', 'revisao']);
    function semModelo(texto) {
        const linhas = String(texto ?? '').split('\n'), out = [];
        for (let i = 0; i < linhas.length; i++) {
            const topo = /^>\s*\[!(\w+)\]/.exec(linhas[i]);
            if (topo && DO_MODELO.has(topo[1])) {
                let j = i + 1;
                while (j < linhas.length && /^>/.test(linhas[j])) j++;
                const vazio = linhas.slice(i + 1, j).every(l => !l.replace(/^>\s?/, '').replace(/^\s*(?:[-*+]|\d+[.)])?\s*/, '').trim());
                if (vazio) { i = j - 1; continue; }
            }
            out.push(linhas[i]);
        }
        return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
    }
    /* Uma vez por conta: limpa o modelo vazio de todos os cadernos já salvos. */
    function limparModelo(data, now = Date.now()) {
        const box = ensure(data);
        if (box.semModelo) return 0;
        let mudou = 0;
        for (const item of box.notas) {
            const novo = semModelo(item.texto);
            if (typeof item.texto === 'string' && novo !== item.texto.trim()) { item.texto = novo; item.atualizadoEm = now; mudou++; }
        }
        box.semModelo = now;
        return mudou || 1;
    }
    function migrar(data, now = Date.now()) {
        const box = ensure(data);
        if (box.formato >= FORMATO) return false;
        const copia = JSON.parse(JSON.stringify({ notas: box.notas, versoes: box.versoes, destaques: box.destaques, anotacoes: box.anotacoes }));
        box.migracao = { em: now, de: Number(box.formato) || 1, copia };
        box.formato = FORMATO;
        return true;
    }
    const podeDesfazer = (data, now = Date.now()) => { const m = ensure(data).migracao; return !!(m?.copia && !m.desfeitaEm && now - m.em < DIAS_DESFAZER * 864e5); };
    /* Volta textos, destaques e anotações para antes da migração. O texto de agora vira versão (nada se perde). */
    function desfazerMigracao(data, now = Date.now()) {
        if (!podeDesfazer(data, now)) return false;
        const box = ensure(data), { copia } = box.migracao;
        for (const antiga of copia.notas) {
            const atual = nota(data, antiga.id);
            if (atual) salvar(data, antiga.id, { titulo: antiga.titulo, texto: antiga.texto, fonte: antiga.fonte, status: antiga.status }, now);
            else box.notas.push(antiga);
        }
        const ids = new Set(box.versoes.map(v => v.id));
        box.versoes.push(...copia.versoes.filter(v => !ids.has(v.id)));
        box.destaques = copia.destaques; box.anotacoes = copia.anotacoes;
        box.migracao.desfeitaEm = now;
        return true;
    }
    /* Depois dos 7 dias a cópia sai, para não ocupar espaço. */
    function limparMigracao(data, now = Date.now()) {
        const m = ensure(data).migracao;
        if (m?.copia && now - m.em >= DIAS_DESFAZER * 864e5) { delete m.copia; return true; }
        return false;
    }

    /* Apagar todos os cadernos: guarda uma cópia por DIAS_DESFAZER dias para recuperar. */
    const CAMPOS_TUDO = ['notas', 'versoes', 'destaques', 'anotacoes', 'tinta'];
    function apagarTudo(data, now = Date.now()) {
        const box = ensure(data), total = box.notas.length;
        if (!CAMPOS_TUDO.some(c => lista(box[c]).length)) return 0;
        const copia = JSON.parse(JSON.stringify(Object.fromEntries(CAMPOS_TUDO.map(c => [c, lista(box[c])]))));
        copia.recentes = JSON.parse(JSON.stringify(lista(box.recentes)));
        box.lixeira = { em: now, total, copia };
        box.recentes = [];
        for (const c of CAMPOS_TUDO) if (c !== 'tinta' || Array.isArray(box.tinta)) box[c] = [];
        return Math.max(total, 1);
    }
    const podeRecuperar = (data, now = Date.now()) => { const l = ensure(data).lixeira; return !!(l?.copia && now - l.em < DIAS_DESFAZER * 864e5); };
    /* Volta tudo o que foi apagado. Se o aluno já escreveu de novo no mesmo assunto, o texto de agora vira versão (nada se perde). */
    function recuperarTudo(data, now = Date.now()) {
        if (!podeRecuperar(data, now)) return false;
        const box = ensure(data), { copia } = box.lixeira, troca = new Map();
        for (const antiga of lista(copia.notas)) {
            if (nota(data, antiga.id)) continue;
            const atual = box.notas.find(n => String(n.topicId) === String(antiga.topicId) && String(n.itemId || '') === String(antiga.itemId || ''));
            if (atual) { salvar(data, atual.id, { titulo: antiga.titulo, texto: antiga.texto, fonte: antiga.fonte, status: antiga.status }, now); troca.set('nota:' + antiga.id, 'nota:' + atual.id); troca.set(antiga.id, atual.id); }
            else box.notas.push(antiga);
        }
        const junta = (campo, mover) => { const ids = new Set(lista(box[campo]).map(x => x.id)); const novos = lista(copia[campo]).filter(x => !ids.has(x.id)).map(mover); if (novos.length) box[campo] = [...lista(box[campo]), ...novos]; };
        junta('versoes', v => troca.has(v.notaId) ? { ...v, notaId: troca.get(v.notaId) } : v);
        for (const campo of ['destaques', 'anotacoes', 'tinta']) junta(campo, x => troca.has(x.alvo) ? { ...x, alvo: troca.get(x.alvo) } : x);
        const vistos = new Set(lista(box.recentes).map(x => x.chave));
        box.recentes = [...lista(box.recentes), ...lista(copia.recentes).filter(x => !vistos.has(x.chave))].slice(0, 10);
        delete box.lixeira;
        return true;
    }
    function limparLixeira(data, now = Date.now()) {
        const box = ensure(data);
        if (box.lixeira && !podeRecuperar(data, now)) { delete box.lixeira; return true; }
        return false;
    }

    /* ---------- exportar ---------- */
    function word(titulo, corpoHtml, info = '') {
        return `<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>${esc(titulo)}</title><style>body{font-family:Calibri,Arial,sans-serif;font-size:12pt;line-height:1.45}h1{font-size:20pt}h2{font-size:15pt;margin-top:18pt}h3{font-size:13pt}table{border-collapse:collapse}td,th{border:1px solid #888;padding:4pt 6pt}blockquote{border-left:3pt solid #999;margin-left:0;padding-left:8pt;color:#444}</style></head><body><h1>${esc(titulo)}</h1>${info ? `<p><i>${esc(info)}</i></p>` : ''}${corpoHtml}</body></html>`;
    }
    /* Modo revisão: ficam à vista os títulos, as Perguntas-chave e as Perguntas de revisão; o resto se revela parte por parte. */
    const visivelNaRevisao = (tag, bloco = '') => /^H[1-4]$/.test(String(tag).toUpperCase()) || (String(tag).toUpperCase() === 'ASIDE' && ['chave', 'revisao'].includes(bloco));

    /* ---------- caneta: traços vetoriais presos ao bloco onde foram desenhados ---------- */
    const CANETA = {
        caneta: ['#1f2937', '#1d5fd1', '#d1435b', '#2e9b57'],
        marca: ['#ffd84d', '#7ee081', '#7cc7ff', '#ff9ec4'],
        espessuras: [2, 4, 7],
        MAX_PONTOS: 600, MAX_TRACOS: 1500
    };
    const tinta = data => { const box = ensure(data); if (!Array.isArray(box.tinta)) box.tinta = []; return box.tinta; };
    const tracos = (data, alvo) => tinta(data).filter(t => t.alvo === alvo);
    // Assinatura do bloco: começo do texto sem acento/espaço extra (acha o bloco mesmo se outro entrar acima).
    const assinatura = texto => key(String(texto || '').slice(0, 120)).replace(/\s+/g, ' ').trim().slice(0, 40);
    function limparPontos(pts) {
        const r1 = n => Math.round(n * 10) / 10, saida = [];
        for (const p of lista(pts)) {
            const x = Number(p?.[0]), y = Number(p?.[1]), pr = Number(p?.[2]);
            if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
            const ponto = [r1(x), r1(y), Number.isFinite(pr) ? Math.round(Math.min(1, Math.max(0, pr)) * 100) / 100 : 0.5];
            const ult = saida.at(-1);
            if (ult && Math.hypot(ult[0] - ponto[0], ult[1] - ponto[1]) < 1) continue;
            saida.push(ponto);
        }
        if (saida.length <= CANETA.MAX_PONTOS) return saida;
        const passo = saida.length / CANETA.MAX_PONTOS;
        return Array.from({ length: CANETA.MAX_PONTOS }, (_, i) => saida[Math.min(saida.length - 1, Math.round(i * passo))]).concat([saida.at(-1)]);
    }
    function addTraco(data, campos, now = Date.now(), makeId) {
        const alvo = String(campos?.alvo || '');
        if (!/^(nota|arq):/.test(alvo)) return null;
        const tipo = campos.tipo === 'marca' ? 'marca' : 'caneta';
        const cor = /^#[0-9a-f]{6}$/i.test(campos.cor) ? campos.cor : CANETA[tipo][0];
        const pts = limparPontos(campos.pts);
        if (!pts.length) return null;
        const ancora = { i: Math.max(-1, Math.round(Number(campos.ancora?.i) || 0)), txt: assinatura(campos.ancora?.txt) };
        const traco = { id: makeId ? makeId('traco') : `traco-${now.toString(36)}-${Math.random().toString(36).slice(2, 7)}`, alvo, ancora, w: Math.max(50, Math.round(Number(campos.w) || 600)),
            tipo, cor, esp: Math.min(30, Math.max(1, Number(campos.esp) || 3)), pts, em: now };
        const todos = tinta(data);
        todos.push(traco);
        // Limite por página: sai o traço mais antigo dela.
        const daqui = todos.filter(t => t.alvo === alvo);
        if (daqui.length > CANETA.MAX_TRACOS) ensure(data).tinta = todos.filter(t => t !== daqui[0]);
        return traco;
    }
    function apagarTraco(data, id) {
        const box = ensure(data), achado = tinta(data).find(t => t.id === id) || null;
        if (achado) box.tinta = box.tinta.filter(t => t.id !== id);
        return achado;
    }
    function desfazerTraco(data, alvos) {
        const quais = new Set(lista(alvos)), ultimo = tinta(data).filter(t => quais.has(t.alvo)).sort((a, b) => a.em - b.em).at(-1);
        return ultimo ? apagarTraco(data, ultimo.id) : null;
    }
    /* Bloco onde o traço mora: primeiro pela assinatura (perto do índice antigo), depois pelo índice. */
    function blocoDoTraco(ancora, assinaturas) {
        if (!ancora || ancora.i < 0 || !assinaturas.length) return -1;
        if (ancora.txt) {
            const iguais = assinaturas.map((s, i) => s === ancora.txt ? i : -1).filter(i => i >= 0);
            if (iguais.length) return iguais.reduce((m, i) => Math.abs(i - ancora.i) < Math.abs(m - ancora.i) ? i : m);
        }
        return Math.min(ancora.i, assinaturas.length - 1);
    }
    /* Caminho SVG suave (pontos médios com curvas). escala: largura de agora / largura do desenho. */
    function caminho(pts, escala = 1, dx = 0, dy = 0) {
        const p = lista(pts).map(([x, y]) => [Math.round((x * escala + dx) * 10) / 10, Math.round((y * escala + dy) * 10) / 10]);
        if (!p.length) return '';
        if (p.length === 1) return `M${p[0][0]} ${p[0][1]}l0.1 0`;
        if (p.length === 2) return `M${p[0][0]} ${p[0][1]}L${p[1][0]} ${p[1][1]}`;
        let d = `M${p[0][0]} ${p[0][1]}`;
        for (let i = 1; i < p.length - 1; i++) {
            const mx = Math.round((p[i][0] + p[i + 1][0]) * 5) / 10, my = Math.round((p[i][1] + p[i + 1][1]) * 5) / 10;
            d += `Q${p[i][0]} ${p[i][1]} ${mx} ${my}`;
        }
        return `${d}L${p.at(-1)[0]} ${p.at(-1)[1]}`;
    }
    // Espessura com a pressão média da caneta (marca-texto fica sempre largo e transparente).
    const largura = t => t.tipo === 'marca' ? t.esp * 4 : Math.round(t.esp * (0.6 + 0.8 * (t.pts.reduce((s, p) => s + (p[2] ?? 0.5), 0) / (t.pts.length || 1))) * 10) / 10;

    const backup = data => { const { migracao, ...resto } = ensure(data); return JSON.stringify({ tipo: 'king-master-cadernos', versao: 1, exportadoEm: new Date().toISOString(), ...resto }, null, 1); };
    const tamanho = data => JSON.stringify(ensure(data)).length;

    return { STATUS, CORES, MAX_VERSOES, MAX_IMAGEM, key, slug, ensure, nota, chave, doAssunto, criar, salvar, versoes, restaurar, apagar, revisei,
        destaques, destacar, apagarDestaques, faixas, inicio, anotar, anotacao, destaquePorId, destaqueEm, notaDoDestaque, corDoDestaque, tirarCor, apagarDestaque, prenderNota, migrarAnotacao, marcacoes, urlImagem, inline, render, sumario, lerArquivo, paraMarkdown,
        temTexto, fonteIa, periodo, estudados, word, backup, tamanho, arvore, porChave, trecho, buscar, abriu, recentes,
        FORMATO, DIAS_DESFAZER, perguntasRevisao, pontoDoErro, apagarTudo, podeRecuperar, recuperarTudo, limparLixeira, migrar, podeDesfazer, desfazerMigracao, limparMigracao, BLOCOS, MODELO, semModelo, limparModelo, blocoHtml, papel,
        LINK_CADERNO, ligacoesDe, citadoEm, chaveDaNota, visivelNaRevisao,
        CANETA, tracos, addTraco, apagarTraco, desfazerTraco, assinatura, blocoDoTraco, caminho, largura };
});
