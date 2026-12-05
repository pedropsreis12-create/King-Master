/* Caderno de Revisão (aba de Revisões): um caderno por assunto do checklist.
   Lista à esquerda (Matéria > Conteúdo), leitura à direita. Texto do aluno (editável, com versões) e,
   quando existe, o caderno em arquivo (cadernos/*.md, escrito pelo Claude), só leitura, com destaques e anotações por seção.
   Os dados ficam em appData.cadernosRevisao (cadernos-core.js). */
(() => {
    const C = window.KingCadernosCore, UI = window.KingUI, B = window.KingBase, Check = window.KingChecklistCore;
    const box = document.getElementById('cadernoRoot');
    if (!C || !UI || !B || !box) return;
    const { esc } = UI;
    const LETRAS = 'ABCDE';
    const dados = () => C.ensure(appData);
    const hoje = () => dataLocalISO();
    const state = { sel: '', busca: '', painel: 'lista', editando: false, cor: 'amarelo', marcador: false, borracha: false, abertos: new Set(), msg: '', ocupado: false };
    try { state.marcador = localStorage.getItem('qg_caderno_marcador') === '1'; } catch { /* só nesta visita */ }

    /* ---------- cadernos em arquivo (cadernos/indice.json) ---------- */
    let indice = null, indiceEm = 0;
    const arquivos = new Map(); // caminho -> texto
    async function carregarIndice(forcar) {
        if (indice && !forcar && Date.now() - indiceEm < 60000) return indice;
        try {
            const r = await fetch(`cadernos/indice.json?t=${Date.now()}`, { cache: 'no-store' });
            const lido = r.ok ? await r.json() : { cadernos: [] };
            indice = new Map((Array.isArray(lido.cadernos) ? lido.cadernos : []).filter(c => c && c.assunto && /^cadernos\/[\w\-/]+\.md$/.test(c.arquivo)).map(c => [String(c.assunto), c]));
            indiceEm = Date.now();
        } catch { indice ||= new Map(); }
        return indice;
    }
    async function lerArquivo(caminho) {
        if (arquivos.has(caminho)) return arquivos.get(caminho);
        const r = await fetch(`${caminho}?t=${Date.now()}`, { cache: 'no-store' });
        if (!r.ok) throw new Error('Não foi possível abrir o caderno agora.');
        const texto = await r.text();
        arquivos.set(caminho, texto);
        return texto;
    }

    /* ---------- assuntos com caderno ---------- */
    const itensDe = topic => Check?.items ? Check.items(topic) : (topic.itens || []);
    function assuntos() {
        const lista = [], notas = dados().notas, idx = indice || new Map();
        for (const subject of appData.cycleItems || []) for (const topic of subject.topicos || []) {
            const doConteudo = notas.find(n => String(n.topicId) === String(topic.id) && !n.itemId);
            const arqConteudo = topic.base ? idx.get(String(topic.base)) || null : null;
            if (doConteudo || arqConteudo) lista.push({ subject, topic, item: null, nota: doConteudo || null, arquivo: arqConteudo });
            for (const item of itensDe(topic)) {
                const nota = notas.find(n => String(n.topicId) === String(topic.id) && String(n.itemId) === String(item.id)) || null;
                const arquivo = idx.get(String(item.id)) || null;
                if (nota || arquivo) lista.push({ subject, topic, item, nota, arquivo });
            }
        }
        return lista;
    }
    const chaveDe = a => C.chave({ topicId: a.topic.id, itemId: a.item?.id || '' }) + `@${a.topic.id}`;
    const tituloDe = a => a.nota?.titulo && a.nota.titulo !== 'Caderno' ? a.nota.titulo : a.arquivo?.titulo || a.item?.nome || a.topic.nome;
    const atual = () => assuntos().find(a => chaveDe(a) === state.sel) || null;
    /* Assunto tem caderno? (para o ícone no Mapa da memória e em Matérias) */
    function temCaderno(subject, topic) {
        if (!topic) return false;
        if (dados().notas.some(n => String(n.topicId) === String(topic.id))) return true;
        return !!indice && ((topic.base && indice.has(String(topic.base))) || itensDe(topic).some(item => indice.has(String(item.id))));
    }

    /* ---------- lista ---------- */
    function listaHtml() {
        const termo = UI.norm(state.busca), todos = assuntos().filter(a => !termo || UI.norm(`${a.subject.subject} ${a.topic.nome} ${a.item?.nome || ''} ${tituloDe(a)} ${a.nota?.texto || ''}`).includes(termo));
        const materias = new Map();
        for (const a of todos) {
            const m = materias.get(a.subject.id) || { subject: a.subject, conteudos: new Map() };
            const c = m.conteudos.get(a.topic.id) || { topic: a.topic, itens: [] };
            c.itens.push(a); m.conteudos.set(a.topic.id, c); materias.set(a.subject.id, m);
        }
        const aberto = id => termo || state.abertos.has(id) || [...materias.values()].some(m => [...m.conteudos.values()].some(c => c.itens.some(a => chaveDe(a) === state.sel) && (id === `m${m.subject.id}` || id === `c${c.topic.id}`)));
        return `<div class="cad-busca"><input class="qg-input" type="search" data-cad-busca value="${esc(state.busca)}" placeholder="Buscar nos cadernos" aria-label="Buscar nos cadernos"></div>
            <div class="qg-row cad-acoes"><button type="button" class="qg-btn" data-cad="novo">${B.ph('plus')} Novo caderno</button></div>
            <div class="qg-row cad-acoes"><button type="button" class="qg-pill" data-cad="semana">${B.ph('calendar-blank')} Revisão da semana</button><button type="button" class="qg-pill" data-cad="mes">${B.ph('calendar-blank')} Revisão do mês</button><button type="button" class="qg-pill" data-cad="backup">${B.ph('upload-simple')} Backup (JSON)</button></div>
            <nav class="cad-arvore" aria-label="Cadernos por matéria">${materias.size ? [...materias.values()].map(m => `<details class="cad-materia" data-grupo="m${esc(m.subject.id)}"${aberto(`m${m.subject.id}`) ? ' open' : ''} ${window.KingMaterias?.color(m.subject) || ''}><summary>${B.icon(m.subject.subject, 26)}<b>${esc(m.subject.subject)}</b><span>${[...m.conteudos.values()].reduce((n, c) => n + c.itens.length, 0)}</span></summary>
                ${[...m.conteudos.values()].map(c => `<details class="cad-conteudo" data-grupo="c${esc(c.topic.id)}"${aberto(`c${c.topic.id}`) ? ' open' : ''}><summary>${esc(c.topic.nome)}</summary>${c.itens.map(a => `<button type="button" class="cad-item${chaveDe(a) === state.sel ? ' on' : ''}" data-abrir="${esc(chaveDe(a))}"${chaveDe(a) === state.sel ? ' aria-current="true"' : ''}><span>${esc(tituloDe(a))}</span><small>${a.arquivo ? 'arquivo' : ''}${a.arquivo && a.nota?.texto ? ' + ' : ''}${a.nota?.texto ? 'minhas notas' : ''}${a.nota?.status === 'revisado' ? ' · revisado' : ''}</small></button>`).join('')}</details>`).join('')}</details>`).join('') : `<p class="qg-muted cad-vazio">${state.busca ? 'Nada encontrado.' : 'Nenhum caderno ainda. Toque em Novo caderno e escolha a matéria, o conteúdo e o assunto.'}</p>`}</nav>`;
    }

    /* ---------- leitura ---------- */
    const corBotoes = () => `<div class="cad-cores${state.marcador || state.borracha ? '' : ' off'}" role="group" aria-label="Marca-texto: toque numa cor para ligar e de novo para desligar">${Object.entries(C.CORES).map(([id, [nome, fundo]]) => `<button type="button" data-cor="${id}" style="background:${fundo}" aria-pressed="${state.marcador && !state.borracha && state.cor === id}" aria-label="Marca-texto ${nome}" title="${nome}"></button>`).join('')}<button type="button" class="cad-borracha" data-cad="borracha" aria-pressed="${state.borracha}" aria-label="Borracha" title="Borracha: toque num destaque">${B.ph('x')}</button></div>`;
    function cabecalho(a) {
        const nota = a.nota, revis = nota?.revisadoEm || [], rel = (nota?.relacionados || []).map(id => dados().notas.find(n => n.id === id)).filter(Boolean);
        return `<header class="cad-cab" ${window.KingMaterias?.color(a.subject) || ''}>
            <button type="button" class="qg-pill cad-voltar" data-cad="voltar">${B.ph('caret-left')} Cadernos</button>
            <small>${esc(a.subject.subject)} · ${esc(a.topic.nome)}${a.item ? ` · ${esc(a.item.nome)}` : ''}</small>
            <h1>${esc(tituloDe(a))}</h1>
            <div class="qg-row">${nota ? `<span class="qg-pill${nota.status === 'revisado' ? ' cad-ok' : ''}">${C.STATUS[nota.status] || 'Rascunho'}</span>` : ''}${nota?.fonte ? `<span class="qg-pill">${B.ph('books')} ${esc(nota.fonte)}</span>` : ''}${a.arquivo?.atualizadoEm ? `<span class="qg-pill">Arquivo de ${UI.br(a.arquivo.atualizadoEm)}</span>` : ''}${revis.length ? `<span class="qg-pill" title="${esc(revis.map(UI.br).join(', '))}">Revisado ${revis.length}× · último ${UI.br(revis.at(-1))}</span>` : ''}</div>
            ${rel.length ? `<p class="cad-rel">Relacionados: ${rel.map(n => `<button type="button" class="qs-link" data-rel="${esc(n.id)}">${esc(n.titulo)}</button>`).join(' · ')}</p>` : ''}
        </header>`;
    }
    function barra(a) {
        return `<div class="cad-barra">${state.editando ? '' : corBotoes()}<div class="qg-row cad-botoes">${state.editando ? '' : `<button type="button" class="qg-btn light" data-cad="editar">${B.ph('pencil-simple')} Editar</button><button type="button" class="qg-btn" data-cad="revisei">${B.ph('check')} Revisei</button>`}
            <details class="cad-mais"><summary class="qg-btn light">Mais ${B.ph('caret-down')}</summary><div>
            <button type="button" class="qs-link" data-cad="questoes">${B.ph('lightning')} Gerar questões do meu caderno</button>
            <button type="button" class="qs-link" data-cad="flash">${B.ph('cards')} Gerar flashcards do meu caderno</button>
            <button type="button" class="qs-link" data-cad="versoes"${a.nota ? '' : ' disabled'}>${B.ph('clock')} Versões</button>
            <button type="button" class="qs-link" data-cad="word">${B.ph('note-pencil')} Exportar para Word</button>
            ${a.nota ? `<button type="button" class="qs-link cad-perigo" data-cad="apagar">${B.ph('trash')} Apagar minhas notas</button>` : ''}</div></details></div></div>`;
    }
    let partesArquivo = null; // seções do arquivo aberto
    function leituraHtml(a, { sobreposto = false } = {}) {
        const nota = a.nota, proprio = C.render(nota?.texto || '', { prefixo: 'cad-n' });
        const secoes = partesArquivo?.secoes || [], alvoArq = s => `arq:${a.arquivo?.assunto || a.item?.id || a.topic.id}#${s.id}`;
        const titulos = [...secoes.flatMap(s => C.render(s.texto, { prefixo: `cad-a-${s.id}` }).titulos), ...(proprio.titulos.length ? [{ nivel: 2, texto: 'Minhas notas', id: 'cad-minhas' }, ...proprio.titulos] : [])].filter(t => t.nivel <= 3);
        const arquivoHtml = secoes.length ? `<section class="cad-arquivo" aria-label="Caderno">${secoes.map(s => { const alvo = alvoArq(s), nota2 = C.anotacao(appData, alvo); return `<div class="cad-sec"><div class="cad-texto markdown-cad" data-alvo="${esc(alvo)}">${C.render(s.texto, { prefixo: `cad-a-${s.id}` }).html}</div>${sobreposto ? (nota2 ? `<aside class="cad-anot"><b>Minha anotação</b><p>${esc(nota2)}</p></aside>` : '') : `<details class="cad-anot"${nota2 ? ' open' : ''}><summary>${B.ph('pencil-line')} ${nota2 ? 'Minha anotação' : 'Anotar nesta parte'}</summary><textarea class="qg-input" data-anot="${esc(alvo)}" rows="3" maxlength="4000" placeholder="Sua anotação fica só na sua conta, sem mudar o caderno.">${esc(nota2)}</textarea></details>`}</div>`; }).join('')}</section>` : (a.arquivo && !partesArquivo ? '<div class="qs-load"><i></i><i></i><i></i></div>' : '');
        const editor = state.editando && !sobreposto;
        if (editor) return `${cabecalho(a)}${barra(a)}<p class="qg-muted cad-dica">Aqui você edita as suas notas.${secoes.length ? " O caderno em arquivo continua igual e volta a aparecer quando você salvar." : ""}</p><article class="cad-corpo">${editorHtml(a)}</article>${state.msg ? `<p class="cad-msg" role="status">${esc(state.msg)}</p>` : ""}`;
        const proprioHtml = editor ? editorHtml(a) : nota?.texto ? `<section class="cad-nota"><h2 id="cad-minhas" class="cad-rotulo">${secoes.length ? 'Minhas notas' : ''}</h2><div class="cad-texto markdown-cad" data-alvo="nota:${esc(nota.id)}">${proprio.html}</div></section>` : secoes.length ? '' : `<p class="qg-muted cad-vazio">Este caderno ainda não tem texto. Toque em Editar para escrever.</p>`;
        return `${cabecalho(a)}${sobreposto ? corBotoes() : barra(a)}${titulos.length > 1 && !editor ? `<details class="cad-sumario"${titulos.length <= 12 ? ' open' : ''}><summary>Sumário</summary><ol>${titulos.map(t => `<li class="n${t.nivel}"><a href="#${esc(t.id)}" data-ir="${esc(t.id)}">${esc(t.texto)}</a></li>`).join('')}</ol></details>` : ''}
            <article class="cad-corpo${state.borracha ? ' apagando' : state.marcador ? ' pintando' : ''}">${arquivoHtml}${proprioHtml}</article>${state.msg ? `<p class="cad-msg" role="status">${esc(state.msg)}</p>` : ''}`;
    }

    /* ---------- editor ---------- */
    const chaveRascunho = id => `qg_caderno_rascunho:${id}`;
    const lerRascunho = id => { try { return JSON.parse(localStorage.getItem(chaveRascunho(id)) || 'null'); } catch { return null; } };
    function editorHtml(a) {
        const nota = a.nota, outros = dados().notas.filter(n => n.id !== nota.id);
        const ferramentas = [['h2', 'Título', 'T'], ['h3', 'Subtítulo', 't'], ['bold', 'Negrito', '<b>N</b>'], ['italic', 'Itálico', '<i>I</i>'], ['ul', 'Lista', '•'], ['ol', 'Lista numerada', '1.'], ['tabela', 'Tabela', '▦'], ['imagem', 'Imagem', B.ph('image')], ['formula', 'Fórmula', '∑']];
        return `<form class="cad-form" data-cad-form>
            <div class="cad-campos"><label>Título<input class="qg-input" name="titulo" maxlength="120" value="${esc(nota.titulo === 'Caderno' ? tituloDe(a) : nota.titulo)}"></label>
            <label>Fonte (aula, livro, página)<input class="qg-input" name="fonte" maxlength="200" value="${esc(nota.fonte)}" placeholder="Ex.: Aula 3 do professor X, livro Y p. 42"></label>
            <label>Situação<select class="qg-input" name="status">${UI.options(Object.entries(C.STATUS), nota.status)}</select></label>
            ${outros.length ? `<label>Cadernos relacionados<select class="qg-input" name="relacionados" multiple size="${Math.min(5, outros.length)}">${outros.map(n => `<option value="${esc(n.id)}"${(nota.relacionados || []).includes(n.id) ? ' selected' : ''}>${esc(n.titulo)}</option>`).join('')}</select></label>` : ''}</div>
            <div class="cad-ferramentas" role="toolbar" aria-label="Formatação">${ferramentas.map(([id, nome, rotulo]) => `<button type="button" data-fmt="${id}" aria-label="${nome}" title="${nome}">${rotulo}</button>`).join('')}<input type="file" accept="image/*" data-cad-imagem hidden></div>
            <div class="cad-texto markdown-cad cad-editor" contenteditable="true" spellcheck="true" data-editor aria-label="Texto do caderno"></div>
            <div class="qg-row cad-salvar"><button type="submit" class="qg-btn">${B.ph('check')} Salvar</button><button type="button" class="qg-btn light" data-cad="cancelar">Cancelar</button><small class="qg-muted">O rascunho fica salvo neste aparelho enquanto você escreve.</small></div></form>`;
    }
    // Colar de outro lugar: mantém títulos, negrito, listas, tabelas e imagens, e joga fora o resto (como o safeDraftHtml do Fênix).
    const PERMITIDAS = new Set(['P', 'DIV', 'BR', 'STRONG', 'B', 'EM', 'I', 'U', 'S', 'H1', 'H2', 'H3', 'H4', 'UL', 'OL', 'LI', 'BLOCKQUOTE', 'PRE', 'CODE', 'TABLE', 'THEAD', 'TBODY', 'TR', 'TH', 'TD', 'HR', 'SPAN', 'IMG', 'A']);
    function htmlSeguro(html) {
        const doc = new DOMParser().parseFromString(html, 'text/html');
        for (const el of [...doc.body.querySelectorAll('*')]) {
            if (['SCRIPT', 'STYLE', 'IFRAME', 'OBJECT', 'EMBED', 'SVG', 'MATH', 'FORM', 'INPUT', 'BUTTON', 'TEMPLATE', 'META', 'LINK'].includes(el.tagName)) { el.remove(); continue; }
            if (!PERMITIDAS.has(el.tagName)) { el.replaceWith(...el.childNodes); continue; }
            const src = el.tagName === 'IMG' ? C.urlImagem(el.getAttribute('src') || '') : '', href = el.tagName === 'A' && /^https:\/\//.test(el.getAttribute('href') || '') ? el.getAttribute('href') : '', alt = (el.getAttribute('alt') || '').slice(0, 200), nimg = el.getAttribute('data-nimg');
            for (const at of [...el.attributes]) el.removeAttribute(at.name);
            if (el.tagName === 'IMG') { if (nimg && /^[\w-]{4,90}$/.test(nimg)) el.setAttribute('data-nimg', nimg); else if (src) el.setAttribute('src', src); else { el.remove(); continue; } el.setAttribute('alt', alt); }
            if (href) el.setAttribute('href', href);
        }
        return doc.body.innerHTML;
    }
    function abrirEditor(a) {
        const area = box.querySelector('[data-editor]');
        if (!area) return;
        const salvo = lerRascunho(a.nota.id);
        area.innerHTML = htmlSeguro(salvo?.html || C.render(a.nota.texto).html);
        imagensNuvem(area);
        if (salvo) state.msg = salvo.base !== a.nota.texto ? 'Rascunho recuperado. O texto salvo mudou depois; confira antes de salvar.' : 'Rascunho recuperado deste aparelho.';
        area.addEventListener('input', () => guardarRascunho(a));
        area.addEventListener('paste', event => {
            event.preventDefault();
            const html = event.clipboardData.getData('text/html'), texto = event.clipboardData.getData('text/plain');
            if (html) document.execCommand('insertHTML', false, C.render(C.paraMarkdown(new DOMParser().parseFromString(htmlSeguro(html), 'text/html').body)).html);
            else document.execCommand('insertText', false, texto);
            guardarRascunho(a);
        });
        area.addEventListener('keydown', event => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') { event.preventDefault(); salvarEditor(a); } });
        area.focus({ preventScroll: true });
    }
    function guardarRascunho(a) {
        const area = box.querySelector('[data-editor]');
        if (!area) return;
        try { localStorage.setItem(chaveRascunho(a.nota.id), JSON.stringify({ html: area.innerHTML, base: a.nota.texto, em: Date.now() })); }
        catch { aviso('Sem espaço para o rascunho neste aparelho. Salve antes de sair.', true); }
    }
    function salvarEditor(a) {
        const form = box.querySelector('[data-cad-form]'), area = box.querySelector('[data-editor]');
        if (!form || !area) return;
        const texto = C.paraMarkdown(area), campos = new FormData(form);
        const antes = structuredClone(dados());
        try {
            C.salvar(appData, a.nota.id, { titulo: campos.get('titulo') || tituloDe(a), fonte: campos.get('fonte'), status: campos.get('status'), relacionados: campos.getAll('relacionados'), texto });
            if (!guardar(antes)) return;
            try { localStorage.removeItem(chaveRascunho(a.nota.id)); } catch { /* fica o rascunho */ }
            state.editando = false; state.msg = 'Caderno salvo. A versão anterior ficou guardada em Versões.';
            render();
        } catch (erro) { aviso(erro.message, true); }
    }
    function formatar(tipo, a) {
        const area = box.querySelector('[data-editor]');
        area?.focus();
        if (tipo === 'h2' || tipo === 'h3') document.execCommand('formatBlock', false, tipo.toUpperCase());
        if (tipo === 'bold' || tipo === 'italic') document.execCommand(tipo);
        if (tipo === 'ul') document.execCommand('insertUnorderedList');
        if (tipo === 'ol') document.execCommand('insertOrderedList');
        if (tipo === 'tabela') document.execCommand('insertHTML', false, '<table><thead><tr><th>Coluna 1</th><th>Coluna 2</th></tr></thead><tbody><tr><td>&nbsp;</td><td>&nbsp;</td></tr><tr><td>&nbsp;</td><td>&nbsp;</td></tr></tbody></table><p><br></p>');
        if (tipo === 'formula') document.execCommand('insertText', false, '$ a^2 + b^2 = c^2 $');
        if (tipo === 'imagem') return box.querySelector('[data-cad-imagem]')?.click();
        guardarRascunho(a);
    }

    /* ---------- imagens: comprimidas (máx. 300 KB), guardadas no aparelho e na nuvem ---------- */
    let banco = null;
    const abrirBanco = () => banco ||= new Promise((ok, falha) => { const r = indexedDB.open('king-cadernos', 1); r.onupgradeneeded = () => r.result.createObjectStore('img', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => falha(r.error); }).catch(e => { banco = null; throw e; });
    async function imagemLocal(id, valor) {
        const db = await abrirBanco(), loja = db.transaction('img', valor ? 'readwrite' : 'readonly').objectStore('img');
        return new Promise((ok, falha) => { const r = valor ? loja.put(valor) : loja.get(id); r.onsuccess = () => ok(valor || r.result || null); r.onerror = () => falha(r.error); });
    }
    async function comprimir(arquivo) {
        const bmp = await createImageBitmap(arquivo);
        let lado = Math.min(1600, Math.max(bmp.width, bmp.height)), qualidade = .82, url = '';
        for (let vez = 0; vez < 8; vez++) {
            const escala = lado / Math.max(bmp.width, bmp.height), tela = document.createElement('canvas');
            tela.width = Math.max(1, Math.round(bmp.width * escala)); tela.height = Math.max(1, Math.round(bmp.height * escala));
            const g = tela.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, tela.width, tela.height); g.drawImage(bmp, 0, 0, tela.width, tela.height);
            url = tela.toDataURL('image/webp', qualidade);
            if (!url.startsWith('data:image/webp')) url = tela.toDataURL('image/jpeg', qualidade);
            const bytes = Math.ceil((url.length - url.indexOf(',') - 1) * 3 / 4);
            if (bytes <= C.MAX_IMAGEM) return { dataUrl: url, width: tela.width, height: tela.height, type: url.slice(5, url.indexOf(';')) };
            if (qualidade > .55) qualidade -= .12; else lado = Math.round(lado * .8);
        }
        throw new Error('A imagem continua grande demais. Tente uma foto menor.');
    }
    async function inserirImagem(arquivo, a) {
        if (!arquivo || !/^image\//.test(arquivo.type)) return;
        try {
            aviso('Preparando a imagem…');
            const img = await comprimir(arquivo), id = UI.uid('cadimg').slice(0, 60);
            await imagemLocal(id, { id, ...img });
            window.kingCloud?.saveReviewImage?.({ id, reviewId: `caderno-${a.nota.id}`.slice(0, 40), name: String(arquivo.name || 'Imagem do caderno').slice(0, 100), ...img }).catch(() => {});
            box.querySelector('[data-editor]')?.focus();
            document.execCommand('insertHTML', false, `<img data-nimg="${esc(id)}" src="${esc(img.dataUrl)}" alt="${esc(String(arquivo.name || 'imagem').replace(/\.[a-z]+$/i, '').slice(0, 80))}"><p><br></p>`);
            guardarRascunho(a); aviso('');
        } catch (erro) { aviso(erro.message || 'Não foi possível usar esta imagem.', true); }
    }
    async function imagensNuvem(raiz) {
        for (const el of raiz.querySelectorAll('img[data-nimg]')) {
            if (el.getAttribute('src')) continue;
            const id = el.dataset.nimg;
            try {
                let img = await imagemLocal(id).catch(() => null);
                if (!img && window.kingCloud?.getReviewImage) { img = await window.kingCloud.getReviewImage(id); imagemLocal(id, { id, dataUrl: img.dataUrl, width: img.width, height: img.height, type: img.type }).catch(() => {}); }
                if (img?.dataUrl) el.src = img.dataUrl; else el.alt = 'Imagem não encontrada';
            } catch { el.alt = 'Imagem indisponível agora'; }
        }
    }

    /* ---------- fórmulas (KaTeX, carregado só quando precisa) ---------- */
    const KATEX = 'https://cdn.jsdelivr.net/npm/katex@0.16.22/dist/';
    let katex = null;
    function carregarKatex() {
        return katex ||= new Promise((ok, falha) => {
            const css = document.createElement('link');
            Object.assign(css, { rel: 'stylesheet', href: `${KATEX}katex.min.css`, integrity: 'sha384-5TcZemv2l/9On385z///+d7MSYlvIEw9FuZTIdZ14vJLqWphw7e7ZPuOiCHJcFCP', crossOrigin: 'anonymous' });
            document.head.append(css);
            const script = (src, integrity) => new Promise((pronto, erro) => { const s = document.createElement('script'); Object.assign(s, { src, integrity, crossOrigin: 'anonymous', onload: pronto, onerror: erro }); document.head.append(s); });
            script(`${KATEX}katex.min.js`, 'sha384-cMkvdD8LoxVzGF/RPUKAcvmm49FQ0oxwDF3BGKtDXcEc+T1b2N+teh/OJfpU0jr6').then(() => script(`${KATEX}contrib/auto-render.min.js`, 'sha384-hCXGrW6PitJEwbkoStFjeJxv+fSOOQKOPbJxSfM6G5sWZjAyWhXiTIIAmQqnlLlh')).then(ok, falha);
        }).catch(erro => { katex = null; throw erro; });
    }
    async function formulas(raiz) {
        const alvos = [...raiz.querySelectorAll('.markdown-cad:not([data-editor])')].filter(el => /\$|\\\(/.test(el.textContent));
        if (!alvos.length) return;
        try {
            await carregarKatex();
            for (const el of alvos) window.renderMathInElement?.(el, { delimiters: [{ left: '$$', right: '$$', display: true }, { left: '\\[', right: '\\]', display: true }, { left: '$', right: '$', display: false }, { left: '\\(', right: '\\)', display: false }], throwOnError: false });
        } catch { /* sem internet: a fórmula fica como texto */ }
    }

    /* ---------- marca-texto (CSS Custom Highlight API) ---------- */
    const suporta = () => typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight !== 'undefined';
    const textosDe = el => { const nos = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT); while (w.nextNode()) nos.push(w.currentNode); return nos; };
    function faixa(el, de, ate) {
        let pos = 0, ini = null, fim = null;
        const range = document.createRange();
        for (const no of textosDe(el)) {
            const prox = pos + no.textContent.length;
            if (!ini && de >= pos && de < prox) { range.setStart(no, de - pos); ini = no; }
            if (!fim && ate > pos && ate <= prox) { range.setEnd(no, ate - pos); fim = no; }
            pos = prox;
        }
        return ini && fim ? range : null;
    }
    function pintar(raiz) {
        if (!suporta()) return;
        const porCor = Object.fromEntries(Object.keys(C.CORES).map(c => [c, []]));
        for (const el of raiz.querySelectorAll('[data-alvo]')) for (const f of C.faixas(appData, el.dataset.alvo, el.textContent)) { const r = faixa(el, f.de, f.ate); if (r) porCor[f.cor].push(r); }
        for (const [cor, lista] of Object.entries(porCor)) CSS.highlights.set(`cad-${cor}`, new Highlight(...lista));
    }
    const deslocamento = (el, no, off) => { const r = document.createRange(); r.selectNodeContents(el); r.setEnd(no, off); return r.toString().length; };
    function caretEm(x, y) {
        if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); if (p) { const r = document.createRange(); r.setStart(p.offsetNode, p.offset); return r; } }
        return document.caretRangeFromPoint?.(x, y) || null;
    }
    /* Seleção feita com mouse, dedo ou caneta: pinta (ou apaga) o trecho. */
    function aplicarSelecao(raiz) {
        if (!state.marcador && !state.borracha) return false;
        const sel = getSelection();
        if (!sel || sel.isCollapsed || !sel.rangeCount) return false;
        const range = sel.getRangeAt(0), el = (range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement)?.closest('[data-alvo]');
        if (!el || !raiz.contains(el)) return false;
        const de = deslocamento(el, range.startContainer, range.startOffset), ate = el.contains(range.endContainer) ? deslocamento(el, range.endContainer, range.endOffset) : el.textContent.length;
        const quote = el.textContent.slice(de, ate);
        if (!quote.trim()) return false;
        const antes = structuredClone(dados());
        if (state.borracha) C.apagarDestaques(appData, el.dataset.alvo, el.textContent, de, ate);
        else C.destacar(appData, { alvo: el.dataset.alvo, quote: quote.trim(), offset: de + quote.indexOf(quote.trim()), cor: state.cor });
        sel.removeAllRanges();
        if (guardar(antes)) pintar(raiz);
        return true;
    }
    function apagarNoToque(raiz, x, y) {
        const caret = caretEm(x, y), el = caret && (caret.startContainer.nodeType === 1 ? caret.startContainer : caret.startContainer.parentElement)?.closest('[data-alvo]');
        if (!el || !raiz.contains(el)) return;
        const pos = deslocamento(el, caret.startContainer, caret.startOffset), antes = structuredClone(dados());
        if (C.apagarDestaques(appData, el.dataset.alvo, el.textContent, pos, pos + 1) && guardar(antes)) pintar(raiz);
    }
    /* Caneta (tablet): arrastar pinta direto, sem rolar a página. */
    function ligarCaneta(raiz) {
        const corpo = raiz.querySelector('.cad-corpo');
        if (!corpo) return;
        let inicio = null;
        corpo.addEventListener('pointerdown', e => { if (e.pointerType === 'pen' && state.marcador && !state.borracha) { inicio = caretEm(e.clientX, e.clientY); } });
        corpo.addEventListener('pointermove', e => { if (!inicio || e.pointerType !== 'pen') return; const fim = caretEm(e.clientX, e.clientY); if (fim) try { getSelection().setBaseAndExtent(inicio.startContainer, inicio.startOffset, fim.startContainer, fim.startOffset); } catch { /* fora do texto */ } });
        corpo.addEventListener('pointerup', e => { if (inicio && e.pointerType === 'pen') { inicio = null; aplicarSelecao(raiz); } });
        // Apple Pencil no iPad: impede a rolagem enquanto pinta.
        corpo.addEventListener('touchmove', e => { if (state.marcador && [...e.touches].some(t => t.touchType === 'stylus')) e.preventDefault(); }, { passive: false });
        corpo.addEventListener('mouseup', () => aplicarSelecao(raiz));
        corpo.addEventListener('keyup', () => aplicarSelecao(raiz));
        corpo.addEventListener('touchend', () => setTimeout(() => aplicarSelecao(raiz), 350));
        corpo.addEventListener('click', e => { if (state.borracha && getSelection()?.isCollapsed) apagarNoToque(raiz, e.clientX, e.clientY); });
    }

    /* ---------- salvar ---------- */
    function guardar(antes) {
        try { saveAppData(); return true; }
        catch { if (antes) appData.cadernosRevisao = antes; showToast('Não foi possível salvar. Libere espaço e tente de novo.', true); return false; }
    }
    function aviso(texto, erro) { state.msg = texto; const p = box.querySelector('.cad-msg'); if (p) p.textContent = texto; else if (texto) showToast(texto, erro); }

    /* ---------- tela ---------- */
    async function render() {
        if (!document.getElementById('caderno-revisao')?.classList.contains('active')) return;
        if (box.contains(document.activeElement) && document.activeElement.matches('[data-editor], textarea, input[type=search]')) return;
        if (!indice) await carregarIndice();
        const a = atual();
        if (!a) { state.painel = 'lista'; partesArquivo = null; }
        box.innerHTML = `<div class="cad-layout painel-${state.painel}"><aside class="cad-lista">${listaHtml()}</aside><main class="cad-leitura">${a ? leituraHtml(a) : '<div class="cad-boasvindas"><h1>Caderno de Revisão</h1><p class="qg-muted">Um caderno por assunto, ligado às suas revisões. Escolha um na lista ou crie um novo.</p></div>'}</main></div>`;
        B.hydrate(box);
        if (!a) return;
        if (a.arquivo && !partesArquivo && !state.editando) { carregarPartes(a); return; }
        if (state.editando) return abrirEditor(a);
        depoisDeDesenhar(box.querySelector('.cad-leitura'));
    }
    async function depoisDeDesenhar(raiz) {
        await imagensNuvem(raiz); await formulas(raiz); pintar(raiz); ligarCaneta(raiz);
    }
    async function carregarPartes(a) {
        const caminho = a.arquivo.arquivo;
        try { partesArquivo = { caminho, ...C.lerArquivo(await lerArquivo(caminho)) }; }
        catch (erro) { partesArquivo = { caminho, secoes: [] }; state.msg = erro.message; }
        render();
    }
    function abrir(chave) {
        if (state.editando && !confirm('Sair da edição? O rascunho continua salvo neste aparelho.')) return;
        state.sel = chave; state.painel = 'leitura'; state.editando = false; state.msg = ''; partesArquivo = null;
        try { sessionStorage.setItem('qg_caderno_sel', chave); } catch { /* só nesta visita */ }
        render();
        box.querySelector('.cad-leitura')?.scrollIntoView?.({ block: 'start' });
    }
    function garantirNota(a) {
        if (a.nota) return a.nota;
        const nota = C.criar(appData, { subjectId: a.subject.id, topicId: a.topic.id, itemId: a.item?.id || '', titulo: tituloDe(a) }, { makeId: UI.uid });
        return nota;
    }

    /* ---------- novo caderno ---------- */
    function novo() {
        const materias = (appData.cycleItems || []).filter(s => (s.topicos || []).length);
        if (!materias.length) return showToast('Cadastre suas matérias antes de criar um caderno.', true);
        const node = UI.modal('cadNovo', 'Novo caderno', `<form class="cad-novo" data-novo><label>Matéria<select class="qg-input" name="materia" required>${UI.options(materias.map(s => [s.id, s.subject]), materias[0].id)}</select></label><label>Conteúdo<select class="qg-input" name="conteudo" required></select></label><label>Assunto<select class="qg-input" name="assunto"></select></label><label>Título (opcional)<input class="qg-input" name="titulo" maxlength="120"></label></form>`, '<button type="button" class="qg-btn light" data-close>Cancelar</button><button type="button" class="qg-btn" data-criar>Criar</button>');
        const form = node.querySelector('[data-novo]'), sel = n => form.elements[n];
        const encher = nivel => {
            const s = materias.find(x => String(x.id) === sel('materia').value);
            if (nivel <= 1) sel('conteudo').innerHTML = UI.options((s?.topicos || []).map(t => [t.id, t.nome]), '');
            const t = s?.topicos?.find(x => String(x.id) === sel('conteudo').value);
            sel('assunto').innerHTML = `<option value="">Conteúdo inteiro</option>${UI.options(itensDe(t || {}).map(i => [i.id, i.nome]), itensDe(t || {})[0]?.id || '')}`;
        };
        sel('materia').addEventListener('change', () => encher(1)); sel('conteudo').addEventListener('change', () => encher(2)); encher(1);
        node.querySelector('[data-criar]').addEventListener('click', () => {
            const s = materias.find(x => String(x.id) === sel('materia').value), t = s?.topicos?.find(x => String(x.id) === sel('conteudo').value), item = itensDe(t || {}).find(i => String(i.id) === sel('assunto').value) || null;
            if (!s || !t) return;
            const antes = structuredClone(dados());
            const nota = C.criar(appData, { subjectId: s.id, topicId: t.id, itemId: item?.id || '', titulo: sel('titulo').value || item?.nome || t.nome }, { makeId: UI.uid });
            if (!guardar(antes)) return;
            node.close();
            state.sel = chaveDe({ subject: s, topic: t, item }); state.painel = 'leitura'; state.editando = !nota.texto; state.msg = ''; partesArquivo = null;
            render();
        });
    }

    /* ---------- versões ---------- */
    function versoes(a) {
        const lista = C.versoes(appData, a.nota.id);
        const node = UI.modal('cadVersoes', 'Versões do caderno', lista.length ? `<div class="cad-versoes">${lista.map((v, i) => `<article><header><b>${i === 0 ? 'Atual' : `Versão ${lista.length - i}`}</b><small>${new Date(v.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })} · ${esc(v.titulo)}</small></header><details><summary>Ver texto</summary><div class="markdown-cad">${C.render(v.texto).html || '<p class="qg-muted">Vazio.</p>'}</div></details>${i ? `<button type="button" class="qg-btn light" data-restaurar="${esc(v.id)}">Restaurar esta versão</button>` : ''}</article>`).join('')}</div>` : '<p class="qg-muted">Ainda sem versões.</p>', '', true);
        node.addEventListener('click', e => {
            const id = e.target.closest('[data-restaurar]')?.dataset.restaurar;
            if (!id) return;
            const antes = structuredClone(dados());
            C.restaurar(appData, a.nota.id, id);
            if (!guardar(antes)) return;
            node.close(); state.msg = 'Versão restaurada. A que estava antes também ficou guardada.'; render();
        });
    }

    /* ---------- revisei ---------- */
    function revisei(a) {
        const node = UI.modal('cadRevisei', 'Como foi a revisão?', `<p class="qg-muted">Conta como revisão de ${esc(a.topic.nome)}: a Memória sobe e a próxima revisão é marcada como nas outras.</p><div class="qg-row cad-notas">${[['esqueci', 'Esqueci'], ['esforco', 'Lembrei com esforço'], ['facil', 'Lembrei fácil']].map(([id, nome]) => `<button type="button" class="qg-btn rv-grade ${id}" data-nota="${id}">${nome}</button>`).join('')}</div>`);
        node.addEventListener('click', e => {
            const resposta = e.target.closest('[data-nota]')?.dataset.nota;
            if (!resposta) return;
            const antes = structuredClone(dados());
            const nota = garantirNota(a);
            C.revisei(appData, nota.id, hoje());
            const resultado = window.KingRevisoes?.rateTopic?.(a.subject.id, a.topic.id, resposta);
            if (!resultado && !guardar(antes)) return;
            node.close();
            state.msg = resultado?.date ? `Revisão registrada. Próxima: ${UI.br(resultado.date)}.` : resultado?.mastered ? 'Revisão registrada. Conteúdo dominado!' : 'Revisão registrada.';
            render();
        });
    }

    /* ---------- exportar ---------- */
    function baixar(nome, tipo, conteudo) {
        const url = URL.createObjectURL(new Blob([conteudo], { type: tipo })), link = Object.assign(document.createElement('a'), { href: url, download: nome });
        document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
    function word(a) {
        const corpo = box.querySelector('.cad-corpo')?.cloneNode(true);
        if (!corpo) return;
        corpo.querySelectorAll('details.cad-anot').forEach(d => { const t = d.querySelector('textarea')?.value.trim(); d.replaceWith(Object.assign(document.createElement('p'), { innerHTML: t ? `<i>Minha anotação: ${esc(t)}</i>` : '' })); });
        corpo.querySelectorAll('.katex-mathml').forEach(m => m.remove());
        const info = [a.subject.subject, a.topic.nome, a.item?.nome, a.nota?.fonte && `Fonte: ${a.nota.fonte}`].filter(Boolean).join(' · ');
        baixar(`${C.slug(tituloDe(a))}.doc`, 'application/msword', `﻿${C.word(tituloDe(a), corpo.innerHTML, info)}`);
    }
    const backup = () => baixar(`cadernos-${hoje()}.json`, 'application/json', C.backup(appData));

    /* ---------- IA: só o texto dos meus cadernos ---------- */
    async function partesDe(lista) {
        const partes = [];
        for (const a of lista) {
            let texto = a.nota?.texto || '';
            if (a.arquivo) try { const arq = C.lerArquivo(await lerArquivo(a.arquivo.arquivo)); texto = `${arq.corpo}\n\n${texto}`; } catch { /* sem o arquivo agora */ }
            partes.push({ titulo: `${a.subject.subject} — ${tituloDe(a)}`, texto, a });
        }
        return partes;
    }
    function escolherRecorte(a, titulo, gerar) {
        const node = UI.modal('cadIa', titulo, `<form data-recorte class="cad-novo"><label>Usar o texto de<select class="qg-input" name="recorte">${UI.options([['assunto', `Só este caderno (${tituloDe(a)})`], ['conteudo', `Todo o conteúdo (${a.topic.nome})`], ['materia', `Toda a matéria (${a.subject.subject})`]], 'assunto')}</select></label><label>Quantidade<select class="qg-input" name="qtd">${UI.options([[5, '5'], [10, '10']], 5)}</select></label><p class="qg-muted">A IA usa somente o texto dos cadernos escolhidos, sem acrescentar conteúdo de fora.</p></form>`, '<button type="button" class="qg-btn light" data-close>Cancelar</button><button type="button" class="qg-btn" data-gerar>Gerar</button>');
        node.querySelector('[data-gerar]').addEventListener('click', async ev => {
            const f = node.querySelector('[data-recorte]'), recorte = f.elements.recorte.value, qtd = Number(f.elements.qtd.value);
            const lista = assuntos().filter(x => String(x.subject.id) === String(a.subject.id) && (recorte === 'materia' || String(x.topic.id) === String(a.topic.id)) && (recorte !== 'assunto' || chaveDe(x) === chaveDe(a)));
            ev.target.disabled = true; ev.target.textContent = 'Gerando…';
            try { await gerar(await partesDe(lista), qtd); node.close(); }
            catch (erro) { showToast(erro.message || 'A IA não respondeu agora.', true); ev.target.disabled = false; ev.target.textContent = 'Gerar'; }
        });
    }
    function fonteOuErro(partes) {
        const fonte = C.fonteIa(partes);
        if (!fonte.texto) throw new Error('Seu caderno está vazio ou só tem imagem. Escreva o conteúdo antes de pedir questões: a IA não vai inventar.');
        return fonte;
    }
    async function gerarQuestoes(partes, qtd, rotulo) {
        const fonte = fonteOuErro(partes), usadas = partes.filter(p => fonte.usadas.includes(p.titulo));
        await window.kingGeminiReady;
        if (!window.kingGemini?.generateMockQuestions) throw new Error('A IA não está disponível agora. Entre na sua conta e tente de novo.');
        const materias = [...new Map(usadas.map(p => [p.a.subject.id, p.a.subject])).values()].slice(0, 5);
        const lista = await window.kingGemini.generateMockQuestions({ subjects: materias.map(s => s.subject), topics: usadas.map(p => tituloDe(p.a)).slice(0, 12), count: qtd, level: 'enem', banca: 'ENEM', source: fonte.texto, sourceLabel: rotulo || 'Meus cadernos' });
        if (!lista?.length) throw new Error('A IA não encontrou conteúdo suficiente nos cadernos para criar questões.');
        const QB = window.KingQuestoesBanco, ids = [];
        for (const s of materias) {
            const dela = lista.filter(q => UI.norm(q.subject) === UI.norm(s.subject)), base = usadas.find(p => p.a.subject === s)?.a;
            if (dela.length && base) ids.push(...QB.guardarGeradas(dela, { subject: base.subject, topic: base.topic, item: base.item }).map(q => q.id));
        }
        const entradas = await QB.porIds(ids);
        if (!entradas.length) throw new Error('As questões geradas não passaram na conferência. Tente de novo.');
        showToast(`${entradas.length} questões criadas a partir de ${fonte.usadas.length} caderno(s).${fonte.vazias.length ? ` Sem texto: ${fonte.vazias.length}.` : ''}`);
        window.KingTreino?.start(entradas, { title: rotulo || 'Questões do meu caderno' });
    }
    async function gerarFlashcards(partes, qtd, a) {
        const fonte = fonteOuErro(partes);
        await window.kingGeminiReady;
        if (!window.kingGemini?.generateFlashcards) throw new Error('A IA não está disponível agora. Entre na sua conta e tente de novo.');
        const cards = await window.kingGemini.generateFlashcards({ subject: a.subject.subject, topic: a.topic.nome, source: fonte.texto, sourceLabel: `Meu caderno: ${tituloDe(a)}`.slice(0, 100), sourceType: 'text', count: qtd, level: 'enem', type: 'misto' });
        const node = UI.modal('cadCartoes', 'Flashcards do meu caderno', `<p class="qg-muted">Confira e desmarque o que não quiser.</p><div class="cad-cartoes">${cards.map((c, i) => `<label><input type="checkbox" data-cartao="${i}" checked><span><b>${esc(c.front)}</b><small>${esc(c.back)}</small></span></label>`).join('')}</div>`, '<button type="button" class="qg-btn light" data-close>Cancelar</button><button type="button" class="qg-btn" data-add>Adicionar ao deck</button>', true);
        node.querySelector('[data-add]').addEventListener('click', () => {
            const escolhidos = [...node.querySelectorAll('[data-cartao]:checked')].map(x => cards[Number(x.dataset.cartao)]);
            if (!escolhidos.length) return node.close();
            const fc = window.KingFlashcardsCore.ensure(appData), agora = Date.now(), chave = UI.norm(a.topic.nome);
            let deck = fc.decks.find(d => (d.subjectIds || [d.subjectId]).map(String).includes(String(a.subject.id)) && UI.norm(d.topic) === chave);
            if (!deck) { deck = { id: UI.uid('deck'), name: `${a.subject.subject} · ${a.topic.nome}`.slice(0, 80), subjectId: String(a.subject.id), subjectIds: [String(a.subject.id)], topic: a.topic.nome.slice(0, 100), createdAt: agora, updatedAt: agora }; fc.decks.push(deck); }
            const ja = new Set(fc.cards.filter(c => c.deckId === deck.id).map(c => UI.norm(c.front)));
            const novos = escolhidos.filter(c => !ja.has(UI.norm(c.front))).map(c => ({ id: UI.uid('card'), deckId: deck.id, front: c.front, back: c.back, sourceLabel: `Meu caderno: ${tituloDe(a)}`.slice(0, 100), createdAt: agora, updatedAt: agora }));
            fc.cards.push(...novos);
            if (!guardar()) return;
            node.close(); showToast(`${novos.length} flashcards no deck ${deck.name}.`);
            window.KingFlashcards?.render?.();
        });
    }
    function revisaoPeriodo(modo) {
        const node = UI.modal('cadPeriodo', modo === 'mes' ? 'Revisão do mês' : 'Revisão da semana', `<form class="cad-novo" data-periodo><label>${modo === 'mes' ? 'Mês' : 'Um dia da semana'}<input class="qg-input" name="dia" type="${modo === 'mes' ? 'month' : 'date'}" value="${modo === 'mes' ? hoje().slice(0, 7) : hoje()}" max="${modo === 'mes' ? hoje().slice(0, 7) : hoje()}"></label><p class="qg-muted" data-resumo></p></form>`, '<button type="button" class="qg-btn light" data-close>Cancelar</button><button type="button" class="qg-btn" data-gerar>Gerar 10 questões</button>');
        const form = node.querySelector('[data-periodo]'), resumo = node.querySelector('[data-resumo]');
        const escolher = () => {
            const dia = modo === 'mes' ? `${form.elements.dia.value}-01` : form.elements.dia.value, p = C.periodo(modo === 'mes' ? 'mes' : 'semana', dia), est = C.estudados(appData.historyItems, p);
            const lista = assuntos().filter(a => est.conteudos.has(String(a.topic.id)) && (!a.item || !itensDe(a.topic).some(i => est.assuntos.has(String(i.id))) || est.assuntos.has(String(a.item.id))));
            const semCaderno = new Set([...est.conteudos].filter(id => !lista.some(a => String(a.topic.id) === id)));
            resumo.textContent = `${UI.br(p.de)} a ${UI.br(p.ate)} · ${est.conteudos.size} conteúdos estudados · ${lista.length} cadernos${semCaderno.size ? ` · ${semCaderno.size} sem caderno ficam de fora` : ''}.`;
            return { lista, p };
        };
        form.addEventListener('change', escolher); escolher();
        node.querySelector('[data-gerar]').addEventListener('click', async ev => {
            const { lista, p } = escolher();
            if (!lista.length) return showToast('Nenhum assunto estudado nesse período tem caderno com texto.', true);
            ev.target.disabled = true; ev.target.textContent = 'Gerando…';
            try { await gerarQuestoes(await partesDe(lista), 10, `${modo === 'mes' ? 'Revisão do mês' : 'Revisão da semana'} (${UI.br(p.de)} a ${UI.br(p.ate)})`); node.close(); }
            catch (erro) { showToast(erro.message, true); ev.target.disabled = false; ev.target.textContent = 'Gerar 10 questões'; }
        });
    }

    /* ---------- cliques ---------- */
    box.addEventListener('click', e => {
        const abrirBtn = e.target.closest('[data-abrir]');
        if (abrirBtn) return abrir(abrirBtn.dataset.abrir);
        const ir = e.target.closest('[data-ir]');
        if (ir) { e.preventDefault(); document.getElementById(ir.dataset.ir)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
        const rel = e.target.closest('[data-rel]');
        if (rel) { const n = dados().notas.find(x => x.id === rel.dataset.rel), a = n && assuntos().find(x => x.nota?.id === n.id); if (a) abrir(chaveDe(a)); return; }
        const cor = e.target.closest('[data-cor]');
        if (cor) { const desliga = state.marcador && !state.borracha && state.cor === cor.dataset.cor; Object.assign(state, { cor: cor.dataset.cor, marcador: !desliga, borracha: false, msg: desliga ? 'Marca-texto desligado.' : 'Marca-texto ligado: selecione um trecho para pintar.' }); try { localStorage.setItem('qg_caderno_marcador', state.marcador ? '1' : '0'); } catch { /* só agora */ } return render(); }
        const fmt = e.target.closest('[data-fmt]');
        if (fmt) { const a = atual(); if (a) formatar(fmt.dataset.fmt, a); return; }
        const acao = e.target.closest('[data-cad]')?.dataset.cad, a = atual();
        if (!acao) return;
        const acoes = {
            novo, backup, semana: () => revisaoPeriodo('semana'), mes: () => revisaoPeriodo('mes'),
            voltar() { state.painel = 'lista'; render(); },
            borracha() { state.borracha = !state.borracha; state.msg = state.borracha ? 'Borracha ligada: toque num destaque para apagar.' : ''; render(); },
            editar() { if (!a) return; const antes = structuredClone(dados()); if (!a.nota) { garantirNota(a); if (!guardar(antes)) return; } state.editando = true; state.msg = ''; render(); },
            cancelar() { const n = atual()?.nota; if (n && lerRascunho(n.id) && !confirm('Descartar o rascunho deste caderno?')) return; if (n) try { localStorage.removeItem(chaveRascunho(n.id)); } catch { /* nada */ } state.editando = false; state.msg = ''; render(); },
            revisei: () => a && revisei(a), versoes: () => a?.nota && versoes(a), word: () => a && word(a),
            questoes: () => a && escolherRecorte(a, 'Gerar questões do meu caderno', (partes, qtd) => gerarQuestoes(partes, qtd, `Questões: ${tituloDe(a)}`)),
            flash: () => a && escolherRecorte(a, 'Gerar flashcards do meu caderno', (partes, qtd) => gerarFlashcards(partes, qtd, a)),
            apagar() {
                if (!a?.nota || !confirm('Apagar suas notas, versões e destaques deste caderno? O arquivo do caderno (se houver) continua.')) return;
                const copia = C.apagar(appData, a.nota.id); saveAppData(); render();
                mostrarDesfazer('Notas apagadas.', () => { const b = dados(); b.notas.push(copia.nota); b.versoes.push(...copia.versoes); b.destaques.push(...copia.destaques); saveAppData(); render(); });
            }
        };
        acoes[acao]?.();
    });
    box.addEventListener('submit', e => { if (e.target.matches('[data-cad-form]')) { e.preventDefault(); const a = atual(); if (a) salvarEditor(a); } });
    box.addEventListener('input', e => {
        if (e.target.matches('[data-cad-busca]')) { state.busca = e.target.value; const lista = box.querySelector('.cad-arvore'); if (lista) { const tmp = document.createElement('div'); tmp.innerHTML = listaHtml(); lista.replaceWith(tmp.querySelector('.cad-arvore')); B.hydrate(box); } }
        if (e.target.matches('[data-anot]')) { clearTimeout(e.target._t); e.target._t = setTimeout(() => { C.anotar(appData, e.target.dataset.anot, e.target.value); guardar(); }, 600); }
    });
    box.addEventListener('change', e => { if (e.target.matches('[data-cad-imagem]')) { const a = atual(); if (a) inserirImagem(e.target.files?.[0], a); e.target.value = ''; } });
    box.addEventListener('toggle', e => { const g = e.target.dataset?.grupo; if (g) e.target.open ? state.abertos.add(g) : state.abertos.delete(g); }, true);
    window.addEventListener('beforeunload', () => { if (state.editando) { const a = atual(); if (a?.nota) guardarRascunho(a); } });

    /* ---------- abrir a partir da revisão (por cima da Sessão do dia) ---------- */
    async function abrirSobre(subjectId, topicId) {
        await carregarIndice();
        const lista = assuntos().filter(a => String(a.subject.id) === String(subjectId) && String(a.topic.id) === String(topicId));
        if (!lista.length) return showToast('Este conteúdo ainda não tem caderno.', true);
        const camada = document.createElement('div');
        camada.className = 'qs-screen cad-camada'; camada.setAttribute('role', 'dialog'); camada.setAttribute('aria-modal', 'true'); camada.setAttribute('aria-label', 'Caderno');
        document.body.append(camada);
        let escolhido = lista.sort((x, y) => (y.nota?.atualizadoEm || 0) - (x.nota?.atualizadoEm || 0))[0];
        const fechar = () => { camada.remove(); document.removeEventListener('keydown', esc2); };
        const esc2 = ev => { if (ev.key === 'Escape') fechar(); };
        document.addEventListener('keydown', esc2);
        async function desenhar() {
            partesArquivo = null;
            if (escolhido.arquivo) try { partesArquivo = { caminho: escolhido.arquivo.arquivo, ...C.lerArquivo(await lerArquivo(escolhido.arquivo.arquivo)) }; } catch { partesArquivo = { secoes: [] }; }
            camada.innerHTML = `<header class="qs-top"><button type="button" class="qg-round" data-fechar aria-label="Voltar para a revisão">${B.ph('x')}</button><b>Caderno</b>${lista.length > 1 ? `<select class="qg-input cad-troca" aria-label="Outro caderno deste conteúdo">${UI.options(lista.map(a => [chaveDe(a), tituloDe(a)]), chaveDe(escolhido))}</select>` : ''}</header><div class="cad-leitura cad-sobre">${leituraHtml(escolhido, { sobreposto: true })}</div>`;
            B.hydrate(camada);
            camada.querySelector('.cad-voltar')?.remove();
            const raiz = camada.querySelector('.cad-leitura');
            await depoisDeDesenhar(raiz);
            partesArquivo = null;
        }
        camada.addEventListener('click', ev => {
            if (ev.target.closest('[data-fechar]')) return fechar();
            const cor = ev.target.closest('[data-cor]');
            if (cor) { const desliga = state.marcador && !state.borracha && state.cor === cor.dataset.cor; Object.assign(state, { cor: cor.dataset.cor, marcador: !desliga, borracha: false }); desenhar(); }
            if (ev.target.closest('[data-cad="borracha"]')) { state.borracha = !state.borracha; desenhar(); }
            const ir = ev.target.closest('[data-ir]');
            if (ir) { ev.preventDefault(); camada.querySelector(`#${CSS.escape(ir.dataset.ir)}`)?.scrollIntoView({ behavior: 'smooth' }); }
        });
        camada.addEventListener('change', ev => { if (ev.target.matches('.cad-troca')) { escolhido = lista.find(a => chaveDe(a) === ev.target.value) || escolhido; desenhar(); } });
        desenhar();
    }
    /* Abre a aba já no caderno do conteúdo. */
    async function abrirConteudo(subjectId, topicId) {
        await carregarIndice();
        const a = assuntos().find(x => String(x.subject.id) === String(subjectId) && String(x.topic.id) === String(topicId));
        if (a) { state.sel = chaveDe(a); state.painel = 'leitura'; state.editando = false; partesArquivo = null; }
        showSection('caderno-revisao');
    }

    window.addEventListener('king-master-section', e => { if (e.detail === 'caderno-revisao') { carregarIndice(true).then(() => render()); } });
    window.addEventListener('king-master-data-changed', () => { if (!state.editando && document.getElementById('caderno-revisao')?.classList.contains('active') && !box.contains(document.activeElement)) render(); });
    try { state.sel = sessionStorage.getItem('qg_caderno_sel') || ''; } catch { /* nada */ }
    carregarIndice().then(() => { window.KingRevisoes?.renderMap?.(); window.KingMaterias?.render?.(); render(); });
    window.KingCadernos = { render, temCaderno, abrirSobre, abrirConteudo, carregarIndice };
})();
