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
    const state = { sel: '', busca: '', painel: 'lista', abertos: new Set(), msg: '', ocupado: false, sessao: '', foco: false, revisao: false, painelAberto: false };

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
    const opcoes = () => ({ itensDe, indice: indice || new Map() });
    // A árvore tem todo assunto do checklist; "assuntos()" são só os que já têm caderno (IA e revisão do período).
    const arvore = () => C.arvore(appData, opcoes());
    const assuntos = () => arvore().flatMap(m => m.conteudos.flatMap(c => c.linhas)).filter(a => a.nota || a.arquivo);
    const chaveDe = a => a.chave || `${C.chave({ topicId: a.topic.id, itemId: a.item?.id || '' })}@${a.topic.id}`;
    const tituloDe = a => a.nota?.titulo && a.nota.titulo !== 'Caderno' ? a.nota.titulo : a.arquivo?.titulo || a.item?.nome || a.topic.nome;
    const atual = () => state.sel ? C.porChave(appData, state.sel, opcoes()) : null;
    const nomeLinha = a => a.item ? a.item.nome : 'Visão geral do conteúdo';
    /* Assunto tem caderno? (para o ícone no Mapa da memória e em Matérias) */
    function temCaderno(subject, topic) {
        if (!topic) return false;
        if (dados().notas.some(n => String(n.topicId) === String(topic.id))) return true;
        return !!indice && ((topic.base && indice.has(String(topic.base))) || itensDe(topic).some(item => indice.has(String(item.id))));
    }

    /* ---------- lista ---------- */
    /* Todas as matérias > conteúdos > assuntos; o ponto cheio mostra quem já tem caderno. */
    function arvoreHtml() {
        const sel = atual(), aberto = id => state.abertos.has(id) || (sel && (id === `m${sel.subject.id}` || id === `c${sel.topic.id}`));
        const materias = arvore();
        if (!materias.length) return '<p class="qg-muted cad-vazio">Cadastre suas matérias no Checklist para ver os cadernos aqui.</p>';
        return `<nav class="cad-arvore" aria-label="Cadernos por matéria">${materias.map(({ subject, conteudos, comCaderno }) => `<details class="cad-materia" data-grupo="m${esc(subject.id)}"${aberto(`m${subject.id}`) ? ' open' : ''} ${window.KingMaterias?.color(subject) || ''}><summary>${B.icon(subject.subject, 26)}<b>${esc(subject.subject)}</b>${comCaderno ? `<span title="${comCaderno} com caderno">${comCaderno}</span>` : ''}</summary>
            ${conteudos.map(({ topic, linhas, comCaderno: n }) => `<details class="cad-conteudo" data-grupo="c${esc(topic.id)}"${aberto(`c${topic.id}`) ? ' open' : ''}><summary><span>${esc(topic.nome)}</span>${n ? `<i class="cad-pts" title="${n} com caderno">${n}</i>` : ''}</summary>${linhas.map(a => `<button type="button" class="cad-item${a.chave === state.sel ? ' on' : ''}${a.item ? '' : ' geral'}" data-abrir="${esc(a.chave)}"${a.chave === state.sel ? ' aria-current="true"' : ''}><i class="cad-ponto${a.tem ? ' tem' : ''}" aria-hidden="true"></i><span>${esc(nomeLinha(a))}</span>${a.tem ? '<small class="sr-only">tem caderno</small>' : ''}</button>`).join('')}</details>`).join('')}</details>`).join('')}</nav>`;
    }
    function resultadosHtml() {
        const r = state.resultados;
        if (!r) return '<div class="qs-load"><i></i><i></i><i></i></div>';
        if (!r.length) return `<p class="qg-muted cad-vazio">Nada encontrado para “${esc(state.busca.trim())}”.</p>`;
        return `<div class="cad-resultados">${r.map(x => `<button type="button" class="cad-res" data-abrir="${esc(x.chave)}" ${window.KingMaterias?.color(x.a.subject) || ''}><b>${esc(x.titulo)}</b><small>${esc(x.a.subject.subject)} · ${esc(x.a.topic.nome)}</small>${x.trecho ? `<p>${esc(x.trecho.antes)}<mark>${esc(x.trecho.achado)}</mark>${esc(x.trecho.depois)}</p>` : ''}</button>`).join('')}</div>`;
    }
    const buscando = () => state.busca.trim().length >= 2;
    function listaHtml() {
        return `<div class="cad-busca"><input class="qg-input" type="search" data-cad-busca value="${esc(state.busca)}" placeholder="Buscar em todos os cadernos" aria-label="Buscar no texto de todos os cadernos"></div>
            <div class="cad-lugar">${buscando() ? resultadosHtml() : arvoreHtml()}</div>
            <div class="qg-row cad-acoes"><button type="button" class="qg-pill" data-cad="semana">${B.ph('calendar-blank')} Revisão da semana</button><button type="button" class="qg-pill" data-cad="mes">${B.ph('calendar-blank')} Revisão do mês</button><button type="button" class="qg-pill" data-cad="backup">${B.ph('upload-simple')} Backup (JSON)</button>${dados().notas.length ? `<button type="button" class="qg-pill cad-apagar-tudo" data-cad="apagar-tudo">${B.ph('trash')} Apagar todos os cadernos</button>` : ''}</div>`;
    }
    /* Busca no texto de todos os cadernos: o do aluno e os em arquivo (cada arquivo é lido uma vez). */
    let buscaVez = 0;
    async function fazerBusca() {
        const termo = state.busca.trim(), vez = ++buscaVez;
        if (termo.length < 2) { state.resultados = null; return trocarLista(); }
        const partes = [];
        for (const a of assuntos()) {
            let texto = a.nota?.texto || '';
            if (a.arquivo) try { texto = `${C.lerArquivo(await lerArquivo(a.arquivo.arquivo)).corpo}\n\n${texto}`; } catch { /* sem o arquivo agora */ }
            partes.push({ chave: a.chave, titulo: tituloDe(a), texto, a });
        }
        if (vez !== buscaVez) return;
        state.resultados = C.buscar(partes, termo);
        trocarLista();
    }
    function trocarLista() {
        const lugar = box.querySelector('.cad-lugar');
        if (!lugar) return;
        lugar.innerHTML = buscando() ? resultadosHtml() : arvoreHtml();
        B.hydrate(lugar);
    }

    /* ---------- leitura e escrita na mesma página (o que se vê é o que fica salvo) ---------- */
    /* Largura da folha, tamanho da letra, coluna Cornell e lista escondida: lembrados neste aparelho. */
    const LARGURAS = { media: ['Média', '52rem'], larga: ['Larga', '72rem'], total: ['Total', '100%'] };
    const TAMANHOS = [[0.9, 26], [1.02, 28], [1.14, 31], [1.26, 34], [1.4, 37]];
    const lerPref = (k, d) => { try { return localStorage.getItem(k) ?? d; } catch { return d; } };
    const guardarPref = (k, v) => { try { localStorage.setItem(k, String(v)); } catch { /* só nesta visita */ } };
    const ajuste = {
        // Tela simples: largura e tamanho da letra fixos (os botões saíram).
        largura: 'total',
        letra: 1,
        cornell: lerPref('qg_caderno_cornell', 'aberto') === 'fechado',
        expandido: lerPref('qg_caderno_expandido', '0') === '1'
    };
    function aplicarAjustes() {
        const lay = box.querySelector('.cad-layout');
        if (!lay) return;
        const [letra, linha] = TAMANHOS[ajuste.letra];
        lay.style.setProperty('--cad-largura', LARGURAS[ajuste.largura][1]);
        lay.style.setProperty('--cad-letra', `${letra}rem`); lay.style.setProperty('--cad-linha', `${linha}px`);
        lay.classList.toggle('larg-total', ajuste.largura === 'total');
        lay.classList.toggle('cornell-fechado', ajuste.cornell);
        lay.classList.toggle('expandido', ajuste.expandido);
        box.querySelectorAll('[data-largura]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.largura === ajuste.largura)));
        box.querySelectorAll('[data-letra]').forEach(b => { b.disabled = b.dataset.letra === '-1' ? ajuste.letra === 0 : ajuste.letra === TAMANHOS.length - 1; });
        box.querySelectorAll('[data-cad-expandir]').forEach(b => { b.setAttribute('aria-pressed', String(ajuste.expandido)); b.title = `${ajuste.expandido ? 'Abrir' : 'Fechar'} a lista`; b.setAttribute('aria-label', `${ajuste.expandido ? 'Abrir' : 'Fechar'} a lista de cadernos`); const t = b.querySelector('[data-lista-txt]'); if (t) t.textContent = ajuste.expandido ? 'Abrir lista' : 'Fechar lista'; });
        box.querySelectorAll('[data-cornell-x]').forEach(b => b.setAttribute('aria-expanded', String(!ajuste.cornell)));
        redesenharTinta();
    }
    function mudarAjuste(alvo) {
        if (alvo.dataset.largura) { ajuste.largura = alvo.dataset.largura; guardarPref('qg_caderno_largura', ajuste.largura); }
        else if (alvo.dataset.letra) { ajuste.letra = Math.min(TAMANHOS.length - 1, Math.max(0, ajuste.letra + Number(alvo.dataset.letra))); guardarPref('qg_caderno_letra', ajuste.letra); }
        else if (alvo.matches('[data-cornell-x]')) { ajuste.cornell = !ajuste.cornell; guardarPref('qg_caderno_cornell', ajuste.cornell ? 'fechado' : 'aberto'); }
        else if (alvo.matches('[data-cad-expandir]')) { ajuste.expandido = !ajuste.expandido; guardarPref('qg_caderno_expandido', ajuste.expandido ? '1' : '0'); }
        aplicarAjustes();
    }
    const papelAtual = () => 'liso'; // estilo de página saiu: folha lisa sempre
    function cabecalho(a) {
        const nota = a.nota, rel = (nota?.relacionados || []).map(id => dados().notas.find(n => n.id === id)).filter(Boolean);
        return `<header class="cad-cab" ${window.KingMaterias?.color(a.subject) || ''}>
            <button type="button" class="qg-pill cad-voltar" data-cad="voltar">${B.ph('caret-left')} Cadernos</button>
            <small>${B.icon(a.subject.subject, 20)} ${esc(a.subject.subject)} · ${esc(a.topic.nome)}${a.item ? ` · ${esc(a.item.nome)}` : ''}</small>
            <h1>${esc(tituloDe(a))}</h1>
            <div class="qg-row">${nota ? `<span class="qg-pill${nota.status === 'revisado' ? ' cad-ok' : ''}">${C.STATUS[nota.status] || 'Rascunho'}</span>` : ''}${nota?.fonte ? `<span class="qg-pill">${B.ph('books')} ${esc(nota.fonte)}</span>` : ''}</div>
            ${rel.length ? `<p class="cad-rel">Relacionados: ${rel.map(n => `<button type="button" class="qs-link" data-rel="${esc(n.id)}">${esc(n.titulo)}</button>`).join(' · ')}</p>` : ''}
        </header>`;
    }
    function barra(a) {
        return `<div class="cad-barra">${contadorCartoes(a)}
            ${temCode(a) ? '' : `<span class="cad-salvo" data-salvo aria-live="polite">${a.nota ? `${B.ph('check')} Salvo` : 'Escreva para criar'}</span>`}
            <div class="qg-row cad-botoes">${state.revisao ? `<button type="button" class="qg-btn light" data-cad="revisar" aria-pressed="true">${B.ph('eye')} Sair da revisão</button>` : `<button type="button" class="qg-btn light" data-cad="revisar"${a.nota || a.arquivo ? '' : ' disabled title="Escreva o caderno primeiro"'}>${B.ph('eye-slash')} Modo revisão</button>`}${state.revisao ? '' : `<button type="button" class="qg-btn light" data-cad="marcacoes">${B.ph('bookmark-simple')} Minhas marcações</button>`}<button type="button" class="qg-btn" data-cad="revisei">${B.ph('check')} Revisei</button>
            <details class="cad-mais"><summary class="qg-btn light">Mais ${B.ph('caret-down')}</summary><div>
            <button type="button" class="qs-link" data-cad="detalhes">${B.ph('pencil-simple')} Título, fonte e situação</button>
            <button type="button" class="qs-link" data-cad="questoes">${B.ph('lightning')} Gerar questões do meu caderno</button>
            <button type="button" class="qs-link" data-cad="flash">${B.ph('cards')} Criar cartões deste caderno</button>
            <button type="button" class="qs-link" data-cad="versoes"${a.nota ? '' : ' disabled'}>${B.ph('clock')} Versões</button>
            ${window.KingRevisoes ? `<button type="button" class="qs-link" data-cad="datas">${B.ph('calendar-blank')} Datas de revisão</button>` : ''}
            <p class="cad-mais-titulo">${B.ph('sparkle')} IA só com este caderno</p>
            <button type="button" class="qs-link" data-cad="ia-exemplo">${B.ph('check-circle')} Exemplo resolvido</button>
            <button type="button" class="qs-link" data-cad="ia-resumir">${B.ph('bookmark-simple')} Resumir em 5 linhas</button>
            <button type="button" class="qs-link" data-cad="ia-perguntas">${B.ph('arrows-clockwise')} Perguntas de revisão</button>
            <p class="cad-mais-titulo">${B.ph('upload-simple')} Exportar</p>
            <button type="button" class="qs-link" data-cad="pdf">${B.ph('note-pencil')} PDF ou imprimir</button>
            <button type="button" class="qs-link" data-cad="word">${B.ph('note-pencil')} Exportar para Word</button>
            ${a.nota && !temCode(a) ? `<button type="button" class="qs-link cad-perigo" data-cad="apagar">${B.ph('trash')} Apagar minhas notas</button>` : ''}</div></details></div></div>`;
    }
    let partesArquivo = null; // seções do arquivo aberto
    /* Caderno com conteúdo escrito pelo Code (pasta cadernos/): sem a folha "Minhas notas"; as notas ficam presas aos trechos.
       Se o arquivo não carregou, a folha volta, para não deixar a página vazia. */
    const temCode = a => !!a?.arquivo && !(partesArquivo && !partesArquivo.secoes.length);
    function leituraHtml(a, { sobreposto = false } = {}) {
        const nota = a.nota, proprio = C.render(nota?.texto || '', { prefixo: 'cad-n' });
        const secoes = partesArquivo?.secoes || [], alvoArq = s => `arq:${a.arquivo?.assunto || a.item?.id || a.topic.id}#${s.id}`;
        const titulos = [...secoes.flatMap(s => C.render(s.texto, { prefixo: `cad-a-${s.id}` }).titulos), ...(proprio.titulos.length && !temCode(a) ? [{ nivel: 2, texto: 'Minhas notas', id: 'cad-minhas' }, ...proprio.titulos] : [])].filter(t => t.nivel <= 3);
        const arquivoHtml = secoes.length ? `<section class="cad-arquivo" aria-label="Caderno">${secoes.map(s => { const alvo = alvoArq(s), nota2 = C.anotacao(appData, alvo); return `<div class="cad-sec"><div class="cad-texto markdown-cad" data-alvo="${esc(alvo)}">${C.render(s.texto, { prefixo: `cad-a-${s.id}` }).html}</div>${sobreposto && nota2 ? `<aside class="cad-anot"><b>Minha anotação</b><p>${esc(nota2)}</p></aside>` : ''}</div>`; }).join('')}</section>` : (a.arquivo && !partesArquivo ? '<div class="qs-load"><i></i><i></i><i></i></div>' : '');
        // Página nova: folha em branco (os blocos continuam no menu "/").
        const inicial = nota ? proprio.html : '<p><br></p>';
        const soLer = sobreposto || state.revisao;
        const folha = temCode(a) || (soLer && !nota) ? '' : `<section class="cad-nota">${secoes.length ? `<h2 id="cad-minhas" class="cad-rotulo">Minhas notas</h2>` : ''}<div class="cad-folha papel-${papelAtual()}"><div class="cad-texto markdown-cad ${state.revisao ? 'cad-rev-area' : 'cad-editor'}"${soLer ? '' : ' contenteditable="true" spellcheck="true" data-editor'}${nota ? ` data-alvo="nota:${esc(nota.id)}"` : ''} data-chave="${esc(chaveDe(a))}" aria-label="Minhas notas" aria-multiline="true" role="textbox">${inicial}</div></div>${soLer ? '' : `<p class="cad-dica qg-muted">Digite <kbd>/</kbd> para inserir algo. Selecione um trecho para marcar.</p>`}</section>`;
        const rascunho = !sobreposto && lerRascunho(rascunhoDe(a));
        return `${cabecalho(a)}${sobreposto ? '' : barra(a)}${sobreposto ? '' : painelHtml(a)}${rascunho && !state.revisao ? `<div class="cad-migra" role="status">${B.ph('clock')}<p>Há um rascunho deste aparelho, de ${new Date(rascunho.em).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}, que não chegou a ser salvo.</p><button type="button" class="qs-link" data-cad="rascunho-usar">Recuperar</button><button type="button" class="qs-link" data-cad="rascunho-fora">Descartar</button></div>` : ''}${titulos.filter(t => t.nivel <= 2).length > 1 ? `<details class="cad-sumario"><summary>Sumário</summary><ol>${titulos.filter(t => t.nivel <= 2).map(t => `<li class="n${t.nivel}"><a href="#${esc(t.id)}" data-ir="${esc(t.id)}">${esc(t.texto)}</a></li>`).join('')}</ol></details>` : ''}
            ${state.revisao ? revisaoTopoHtml() : ''}<article class="cad-corpo">${arquivoHtml}${folha}${state.revisao ? '' : citadoHtml(a)}</article>${state.revisao ? revisaoFimHtml() : ''}<input type="file" accept="image/*" data-cad-imagem hidden>${state.msg ? `<p class="cad-msg" role="status">${esc(state.msg)}</p>` : ''}`;
    }

    /* ---------- salvamento automático a cada pausa (versão nova a cada sessão de escrita) ---------- */
    const chaveRascunho = id => `qg_caderno_rascunho:${id}`;
    const rascunhoDe = a => a.nota?.id || a.chave;
    const lerRascunho = id => { try { return JSON.parse(localStorage.getItem(chaveRascunho(id)) || 'null'); } catch { return null; } };
    const JANELA_VERSAO = 10 * 60e3;
    let timerSalvar = 0;
    const editorAberto = () => box.querySelector('[data-editor]');
    function marcarSalvo(texto) { const el = box.querySelector('[data-salvo]'); if (el) { el.innerHTML = texto === 'Salvo' ? `${B.ph('check')} Salvo` : esc(texto); B.hydrate(el); } }
    function soltarEditor() {
        document.activeElement?.blur?.(); clearTimeout(timerSalvar); timerSalvar = 0;
        editorAberto()?.removeAttribute('data-editor');
    }
    function agendarSalvar() { clearTimeout(timerSalvar); marcarSalvo('Salvando…'); timerSalvar = setTimeout(salvarAgora, 1100); }
    function salvarAgora() {
        clearTimeout(timerSalvar);
        // Salva sempre no caderno desta folha (marcado nela), mesmo que a seleção já tenha mudado.
        const area = editorAberto(), a = area?.dataset.chave ? C.porChave(appData, area.dataset.chave, opcoes()) : atual();
        if (!area || !a) return;
        const texto = C.paraMarkdown(area);
        if (!a.nota) {
            // Abrir e não escrever nada não cria caderno.
            if (!C.temTexto(texto) && !/!\[/.test(texto)) return marcarSalvo('Escreva para criar');
        }
        const antes = structuredClone(dados()), criou = !a.nota;
        try {
            const nota = garantirNota(a);
            C.salvar(appData, nota.id, { texto }, Date.now(), { sessao: state.sessao, janela: JANELA_VERSAO });
            if (!guardar(antes)) return marcarSalvo('Não salvou');
            area.dataset.alvo = `nota:${nota.id}`;
            try { localStorage.removeItem(chaveRascunho(a.chave)); } catch { /* nada */ }
            marcarSalvo('Salvo');
            pintar(box.querySelector('.cad-leitura'));
            if (criou) { trocarLista(); const v = box.querySelector('[data-cad="versoes"]'); if (v) v.disabled = false; }
        } catch (erro) { marcarSalvo('Não salvou'); aviso(erro.message, true); }
    }

    /* ---------- editor ---------- */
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
    function ligarEditor(area) {
        if (!area || area.dataset.ligado) return;
        area.dataset.ligado = '1';
        state.sessao ||= UI.uid('sessao');
        area.addEventListener('input', () => { agendarSalvar(); conferirBarra(area); conferirLink(area); redesenharTinta(); });
        // Ao sair da página: salva e desenha as fórmulas digitadas como $...$.
        area.addEventListener('blur', () => { if (timerSalvar) salvarAgora(); setTimeout(() => { if (document.activeElement !== area && area.isConnected) formulasEditor(area); }, 0); });
        area.addEventListener('paste', event => {
            event.preventDefault();
            const html = event.clipboardData.getData('text/html'), texto = event.clipboardData.getData('text/plain');
            if (html) document.execCommand('insertHTML', false, C.render(C.paraMarkdown(new DOMParser().parseFromString(htmlSeguro(html), 'text/html').body)).html);
            else document.execCommand('insertText', false, texto);
            B.hydrate(area); agendarSalvar();
        });
        area.addEventListener('keydown', event => {
            if (menu && teclaNoMenu(event)) return;
            if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 's') { event.preventDefault(); salvarAgora(); }
        });
        area.addEventListener('click', event => {
            const x = event.target.closest('[data-bloco-x]');
            if (x) { event.preventDefault(); tirarBloco(x.closest('.cad-bloco')); return; }
            const tex = event.target.closest('[data-tex]');
            if (tex) { event.preventDefault(); editarFormula(tex); }
        });
        formulasEditor(area);
    }
    function tirarBloco(bloco) {
        if (!bloco) return;
        const par = bloco.parentElement;
        bloco.remove();
        // Cornell sem uma das colunas vira bloco comum.
        if (par?.classList.contains('cad-cornell')) par.replaceWith(...par.childNodes);
        if (!editorAberto()?.textContent.trim() && !editorAberto()?.querySelector('img,hr,table')) editorAberto().innerHTML = '<p><br></p>';
        agendarSalvar();
    }

    /* ---------- menu "/" ---------- */
    const ITENS = [
        ['titulo', 'Título', 'g:H1', 'h2'], ['subtitulo', 'Subtítulo', 'g:H2', 'h3'], ['lista', 'Lista', 'g:•', 'ul'], ['numerada', 'Lista numerada', 'g:1.', 'ol'],
        ['tabela', 'Tabela', 'g:▦', ''], ['formula', 'Fórmula', 'g:∑', ''], ['imagem', 'Imagem', 'image', ''], ['divisor', 'Divisor', 'minus', ''],
        ...['enem', 'exemplo', 'pegadinha', 'formula', 'resumo'].map(t => [`b:${t}`, C.BLOCOS[t][0], C.BLOCOS[t][1], t]),
        // IA só com o texto deste caderno: entra como bloco "IA" (editável e removível).
        ['ia:exemplo', 'Exemplo resolvido (IA)', 'sparkle', ''], ['ia:resumir', 'Resumir em 5 linhas (IA)', 'sparkle', ''], ['ia:perguntas', 'Perguntas de revisão (IA)', 'sparkle', ''], ['ia:flash', 'Criar flashcards (IA)', 'cards', '']
    ];
    let menu = null;
    function blocoDoCursor(area) {
        const sel = getSelection();
        if (!sel?.rangeCount || !sel.isCollapsed) return null;
        let n = sel.anchorNode;
        while (n && n !== area && !(n.nodeType === 1 && /^(P|DIV|H[1-6]|LI)$/.test(n.tagName))) n = n.parentNode;
        return n && n !== area ? n : (sel.anchorNode?.nodeType === 3 && sel.anchorNode.parentNode === area ? sel.anchorNode : null);
    }
    function conferirBarra(area) {
        const bloco = blocoDoCursor(area), m = bloco && String(bloco.textContent).match(/^\/([\p{L}\- ]{0,20})$/u);
        if (!m) return fecharMenu();
        const termo = UI.norm(m[1]), lista = ITENS.filter(([, nome]) => !termo || UI.norm(nome).includes(termo));
        if (!lista.length) return fecharMenu();
        const r = getSelection().getRangeAt(0).getBoundingClientRect(), alvo = r.height ? r : bloco.getBoundingClientRect?.() || r;
        if (!menu) { menu = document.createElement('div'); menu.className = 'cad-menu'; menu.setAttribute('role', 'listbox'); menu.setAttribute('aria-label', 'Inserir bloco'); menu.dataset.skip = ''; document.body.append(menu); menu.addEventListener('mousedown', e => e.preventDefault()); menu.addEventListener('click', e => { const b = e.target.closest('[data-item]'); if (b) escolher(b.dataset.item); }); }
        menu.innerHTML = lista.map(([id, nome, icone], i) => `<button type="button" role="option" data-item="${id}" class="${i === 0 ? 'on' : ''}" aria-selected="${i === 0}">${icone.startsWith('g:') ? `<i class="cad-glifo" aria-hidden="true">${esc(icone.slice(2))}</i>` : B.ph(icone)}<span>${esc(nome)}</span>${id.startsWith('b:') ? '<small>bloco</small>' : ''}</button>`).join('');
        B.hydrate(menu);
        menu._bloco = bloco;
        const top = Math.min(innerHeight - 320, alvo.bottom + 6), left = Math.min(innerWidth - 250, Math.max(8, alvo.left));
        menu.style.transform = `translate(${Math.round(left)}px, ${Math.round(Math.max(8, top))}px)`;
    }
    function fecharMenu() { menu?.remove(); menu = null; }
    function teclaNoMenu(event) {
        const itens = [...menu.querySelectorAll('[data-item]')], i = itens.findIndex(b => b.classList.contains('on'));
        const mover = d => { itens.forEach(b => { b.classList.remove('on'); b.setAttribute('aria-selected', 'false'); }); const b = itens[(i + d + itens.length) % itens.length]; b.classList.add('on'); b.setAttribute('aria-selected', 'true'); b.scrollIntoView({ block: 'nearest' }); };
        if (event.key === 'ArrowDown') { event.preventDefault(); mover(1); return true; }
        if (event.key === 'ArrowUp') { event.preventDefault(); mover(-1); return true; }
        if (event.key === 'Enter' || event.key === 'Tab') { event.preventDefault(); escolher(itens[Math.max(0, i)].dataset.item); return true; }
        if (event.key === 'Escape') { event.preventDefault(); fecharMenu(); return true; }
        return false;
    }
    function escolher(id) {
        if (String(id).startsWith('link:')) return escolherLink(id.slice(5));
        const area = editorAberto(), bloco = menu?._bloco;
        fecharMenu();
        if (!area || !bloco?.isConnected) return;
        // Tira o "/termo" e deixa o cursor na linha vazia.
        const vazio = document.createElement(bloco.tagName === 'LI' ? 'LI' : 'P'); vazio.innerHTML = '<br>';
        if (bloco.nodeType === 3) bloco.replaceWith(vazio); else bloco.replaceWith(vazio);
        const r = document.createRange(); r.setStart(vazio, 0); r.collapse(true); getSelection().removeAllRanges(); getSelection().addRange(r);
        area.focus();
        if (String(id).startsWith('ia:')) { const acao = id.slice(3); if (acao === 'flash') { const a = atual(); return a && criarCartoes(a); } return pedirIa(acao, { depoisDe: vazio }); }
        const item = ITENS.find(x => x[0] === id);
        if (!item) return;
        if (id === 'titulo' || id === 'subtitulo') document.execCommand('formatBlock', false, item[3].toUpperCase());
        else if (id === 'lista') document.execCommand('insertUnorderedList');
        else if (id === 'numerada') document.execCommand('insertOrderedList');
        else if (id === 'tabela') document.execCommand('insertHTML', false, '<table><thead><tr><th>Coluna 1</th><th>Coluna 2</th></tr></thead><tbody><tr><td><br></td><td><br></td></tr><tr><td><br></td><td><br></td></tr></tbody></table><p><br></p>');
        else if (id === 'divisor') document.execCommand('insertHTML', false, '<hr><p><br></p>');
        else if (id === 'imagem') { ondeImagem = getSelection().rangeCount ? getSelection().getRangeAt(0).cloneRange() : null; return box.querySelector('[data-cad-imagem]')?.click(); }
        else if (id === 'formula') return editarFormula(null);
        else if (id.startsWith('b:')) {
            document.execCommand('insertHTML', false, `${C.blocoHtml(item[3])}<p><br></p>`);
            B.hydrate(area);
            const corpo = [...area.querySelectorAll(`.b-${item[3]} .cad-bloco-corpo`)].find(c => c.textContent === '' && c.contains(getSelection().anchorNode)) || [...area.querySelectorAll(`.b-${item[3]} .cad-bloco-corpo`)].at(-1);
            if (corpo) { const rr = document.createRange(); rr.setStart(corpo.firstChild || corpo, 0); rr.collapse(true); getSelection().removeAllRanges(); getSelection().addRange(rr); }
        }
        agendarSalvar();
    }

    /* ---------- fórmulas no editor: aparecem desenhadas e guardam o LaTeX ---------- */
    let ondeFormula = null, ondeImagem = null;
    async function formulasEditor(area) {
        const temDolar = /\$/.test(area.textContent);
        if (!temDolar) return;
        try { await carregarKatex(); } catch { return; /* sem internet: fica como texto, e continua salvando igual */ }
        for (const div of area.querySelectorAll('div.cad-formula:not([data-tex])')) {
            const tex = div.textContent.trim().replace(/^\$\$|\$\$$/g, '');
            div.dataset.tex = `$$${tex}$$`; div.contentEditable = 'false'; div.innerHTML = window.katex.renderToString(tex, { throwOnError: false, displayMode: true });
        }
        const nos = [], w = document.createTreeWalker(area, NodeFilter.SHOW_TEXT, { acceptNode: n => n.parentElement.closest('[data-tex],code,pre') ? NodeFilter.FILTER_REJECT : /\$[^$\n]+\$/.test(n.textContent) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT });
        while (w.nextNode()) nos.push(w.currentNode);
        for (const no of nos) {
            const frag = document.createDocumentFragment();
            let ultimo = 0;
            for (const m of no.textContent.matchAll(/\$([^$\n]+)\$/g)) {
                frag.append(no.textContent.slice(ultimo, m.index));
                frag.append(spanFormula(m[1], false));
                ultimo = m.index + m[0].length;
            }
            frag.append(no.textContent.slice(ultimo));
            no.replaceWith(frag);
        }
    }
    function spanFormula(tex, bloco) {
        const el = document.createElement(bloco ? 'div' : 'span');
        el.className = bloco ? 'cad-formula' : 'cad-tex'; el.contentEditable = 'false';
        el.dataset.tex = bloco ? `$$${tex}$$` : `$${tex}$`; el.title = 'Toque para editar a fórmula';
        try { el.innerHTML = window.katex.renderToString(tex, { throwOnError: false, displayMode: bloco }); } catch { el.textContent = el.dataset.tex; }
        return el;
    }
    function editarFormula(existente) {
        const sel = getSelection();
        ondeFormula = existente || (sel?.rangeCount ? sel.getRangeAt(0).cloneRange() : null);
        const atualTex = existente ? existente.dataset.tex.replace(/^\$\$?|\$\$?$/g, '') : '', bloco = existente ? existente.tagName === 'DIV' : true;
        const node = UI.modal('cadFormula', existente ? 'Editar fórmula' : 'Nova fórmula', `<form class="cad-novo" data-formula><label>Fórmula em LaTeX<input class="qg-input" name="tex" value="${esc(atualTex)}" placeholder="Ex.: F = m \\cdot a" autocomplete="off" spellcheck="false"></label><label class="qg-row"><input type="checkbox" name="bloco"${bloco ? ' checked' : ''}> Em linha própria (centralizada)</label><div class="cad-previa" aria-live="polite"></div><p class="qg-muted">Ex.: \\frac{a}{b} para fração, x^2 para potência, \\sqrt{x} para raiz.</p></form>`, `${existente ? '<button type="button" class="qg-btn light cad-perigo" data-tirar>Tirar</button>' : ''}<button type="button" class="qg-btn light" data-close>Cancelar</button><button type="button" class="qg-btn" data-ok>Pronto</button>`);
        const f = node.querySelector('[data-formula]'), previa = node.querySelector('.cad-previa');
        const ver = () => { carregarKatex().then(() => { previa.innerHTML = f.elements.tex.value.trim() ? window.katex.renderToString(f.elements.tex.value, { throwOnError: false, displayMode: true }) : ''; }).catch(() => { previa.textContent = 'Sem internet: a fórmula aparece desenhada quando a conexão voltar.'; }); };
        f.addEventListener('input', ver); ver();
        setTimeout(() => f.elements.tex.focus(), 50);
        f.addEventListener('submit', e => { e.preventDefault(); node.querySelector('[data-ok]').click(); });
        node.querySelector('[data-tirar]')?.addEventListener('click', () => { existente.remove(); node.close(); agendarSalvar(); });
        node.querySelector('[data-ok]').addEventListener('click', async () => {
            const tex = f.elements.tex.value.trim();
            if (!tex) return node.close();
            try { await carregarKatex(); } catch { /* desenha quando der */ }
            const el = spanFormula(tex, f.elements.bloco.checked), area = editorAberto();
            node.close();
            if (existente) existente.replaceWith(el);
            else if (area) {
                area.focus();
                const r = ondeFormula && area.contains(ondeFormula.startContainer) ? ondeFormula : (() => { const x = document.createRange(); x.selectNodeContents(area); x.collapse(false); return x; })();
                r.insertNode(el);
                if (el.tagName === 'DIV') el.after(Object.assign(document.createElement('p'), { innerHTML: '<br>' }));
                else el.after(document.createTextNode(' '));
            }
            agendarSalvar();
        });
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
            window.kingCloud?.saveReviewImage?.({ id, reviewId: `caderno-${a.nota?.id || a.topic.id}`.slice(0, 40), name: String(arquivo.name || 'Imagem do caderno').slice(0, 100), ...img }).catch(() => {});
            const area = editorAberto();
            if (!area) return;
            area.focus();
            // Volta o cursor para onde estava antes de abrir a escolha do arquivo.
            if (ondeImagem && area.contains(ondeImagem.startContainer)) { getSelection().removeAllRanges(); getSelection().addRange(ondeImagem); }
            else { const r = document.createRange(); r.selectNodeContents(area); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r); }
            document.execCommand('insertHTML', false, `<img data-nimg="${esc(id)}" src="${esc(img.dataUrl)}" alt="${esc(String(arquivo.name || 'imagem').replace(/\.[a-z]+$/i, '').slice(0, 80))}"><p><br></p>`);
            ondeImagem = null; agendarSalvar(); aviso('');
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
        for (const el of raiz.querySelectorAll('[data-alvo]')) for (const f of C.faixas(appData, el.dataset.alvo, el.textContent)) { if (f.soNota) continue; const r = faixa(el, f.de, f.ate); if (r) porCor[f.cor].push(r); }
        for (const [cor, lista] of Object.entries(porCor)) CSS.highlights.set(`cad-${cor}`, new Highlight(...lista));
        iconesNotas(raiz);
    }

    /* ---------- nota presa ao destaque (estilo Kindle): papelzinho, balão e "Minhas marcações" ---------- */
    let balao = null, balaoId = '', quadroPapel = 0;
    const leituraAberta = () => box.querySelector('.cad-leitura');
    const areaDoAlvo = alvo => [...box.querySelectorAll('.cad-corpo [data-alvo]')].find(el => el.dataset.alvo === alvo) || null;
    function rangeDoDestaque(id) {
        const d = C.destaquePorId(appData, id), el = d && areaDoAlvo(d.alvo);
        const f = el && C.faixas(appData, d.alvo, el.textContent).find(x => x.id === id);
        return f ? faixa(el, f.de, f.ate) : null;
    }
    /* O trecho como aparece na tela (sem o código das fórmulas). */
    function trechoVisivel(d) {
        const r = rangeDoDestaque(d.id);
        if (!r) return d.quote;
        const tmp = document.createElement('div');
        tmp.append(r.cloneContents());
        tmp.querySelectorAll('.katex-mathml, annotation, [data-skip]').forEach(m => m.remove());
        return tmp.textContent.replace(/\s+/g, ' ').trim() || d.quote;
    }
    /* Ícone de papel no fim do trecho com nota (no tablet deitado, na margem). Fica fora do texto: não entra no caderno. */
    function iconesNotas(raiz = leituraAberta()) {
        const corpo = raiz?.querySelector('.cad-corpo');
        if (!corpo) return;
        corpo.querySelector(':scope > .cad-papeis')?.remove();
        if (state.revisao) return;
        const camada = document.createElement('div'), base = corpo.getBoundingClientRect();
        const margem = matchMedia('(pointer: coarse) and (orientation: landscape) and (min-width: 900px)').matches;
        camada.className = 'cad-papeis'; camada.dataset.skip = '';
        for (const el of corpo.querySelectorAll('[data-alvo]')) for (const f of C.faixas(appData, el.dataset.alvo, el.textContent)) {
            if (!f.nota) continue;
            const rects = [...(faixa(el, f.de, f.ate)?.getClientRects() || [])].filter(r => r.width || r.height), fim = rects.at(-1);
            if (!fim) continue;
            const b = document.createElement('button');
            b.type = 'button'; b.className = `cad-papel${margem ? ' margem' : ''}`; b.dataset.papel = f.id; b.title = 'Ver nota';
            b.setAttribute('aria-label', `Ver nota: ${f.nota.slice(0, 80)}`);
            b.innerHTML = B.ph('file-text');
            b.style.left = `${Math.round(margem ? base.width - 30 : Math.min(base.width - 22, fim.right - base.left - 3))}px`;
            b.style.top = `${Math.round(fim.top - base.top - (margem ? 0 : 9))}px`;
            camada.append(b);
        }
        if (camada.children.length) corpo.append(camada);
        if (!corpo._papeis) { corpo._papeis = new ResizeObserver(() => agendarPapeis()); corpo._papeis.observe(corpo); }
    }
    const agendarPapeis = () => { cancelAnimationFrame(quadroPapel); quadroPapel = requestAnimationFrame(() => iconesNotas()); };
    addEventListener('resize', agendarPapeis, { passive: true });
    function posicionarBalao() {
        if (!balao) return;
        const r = rangeDoDestaque(balaoId)?.getBoundingClientRect();
        if (!r) return fecharBalao();
        const w = balao.offsetWidth || 340, h = balao.offsetHeight || 200;
        let top = r.bottom + 10;
        if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 10);
        const left = Math.min(innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2));
        balao.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
    }
    function fecharBalao(salvar = true) {
        if (!balao) return;
        if (salvar) balao._salvar?.();
        balao.remove(); balao = null; balaoId = '';
    }
    /* Ler, escrever, trocar a cor ou apagar. A nota salva sozinha a cada pausa. */
    function abrirBalao(id, { focar = false } = {}) {
        fecharBalao(); esconderBarra();
        if (state.revisao || !C.destaquePorId(appData, id) || !rangeDoDestaque(id)) return;
        balao = document.createElement('div'); balaoId = id;
        balao.className = 'cad-balao'; balao.dataset.skip = ''; balao.setAttribute('role', 'dialog'); balao.setAttribute('aria-label', 'Nota do destaque');
        const desenhar = () => {
            const d = C.destaquePorId(appData, id);
            if (!d) return fecharBalao(false);
            const q = trechoVisivel(d);
            balao.innerHTML = `<p class="cad-balao-trecho">“${esc(q.slice(0, 140))}${q.length > 140 ? '…' : ''}”</p><textarea class="qg-input" rows="3" maxlength="4000" data-b-nota placeholder="Escreva sua nota…" aria-label="Sua nota">${esc(d.nota || '')}</textarea><div class="cad-balao-pe"><div class="cad-balao-cores" role="group" aria-label="Cor do destaque">${Object.entries(C.CORES).map(([c, [nome, fundo]]) => { const on = !d.soNota && d.cor === c; return `<button type="button" class="cad-cor${on ? ' on' : ''}" data-b-cor="${c}" style="--m:${fundo}" aria-label="Cor ${nome}" aria-pressed="${on}"></button>`; }).join('')}</div><button type="button" class="qs-link cad-perigo" data-b-apagar>${B.ph('trash')} Apagar</button><button type="button" class="qg-btn" data-b-ok>Pronto</button></div>`;
            B.hydrate(balao);
        };
        let espera = 0;
        const salvar = () => {
            clearTimeout(espera);
            const campo = balao?.querySelector('[data-b-nota]'), d = C.destaquePorId(appData, id);
            if (!campo || !d || (d.nota || '') === campo.value.trim()) return;
            const antes = structuredClone(dados());
            C.notaDoDestaque(appData, id, campo.value);
            if (guardar(antes)) agendarPapeis();
        };
        balao._salvar = salvar;
        balao.addEventListener('input', e => { if (e.target.matches('[data-b-nota]')) { clearTimeout(espera); espera = setTimeout(salvar, 500); } });
        balao.addEventListener('click', e => {
            const b = e.target.closest('button');
            if (!b) return;
            if (b.dataset.bCor) {
                salvar();
                const antes = structuredClone(dados());
                C.corDoDestaque(appData, id, b.dataset.bCor);
                if (guardar(antes)) { pintar(leituraAberta()); }
                desenhar();
            } else if ('bApagar' in b.dataset) {
                const antes = structuredClone(dados());
                C.apagarDestaque(appData, id);
                fecharBalao(false);
                if (guardar(antes)) {
                    pintar(leituraAberta());
                    mostrarDesfazer('Destaque e nota apagados.', () => { appData.cadernosRevisao = antes; guardar(); pintar(leituraAberta()); });
                }
            } else if ('bOk' in b.dataset) fecharBalao();
        });
        balao.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); fecharBalao(); } });
        desenhar();
        document.body.append(balao);
        posicionarBalao();
        if (focar) balao.querySelector('[data-b-nota]').focus({ preventScroll: true });
    }
    document.addEventListener('pointerdown', e => { if (balao && !balao.contains(e.target) && !e.target.closest?.('[data-papel]')) fecharBalao(); }, true);
    addEventListener('scroll', () => { if (balao) posicionarBalao(); }, { passive: true, capture: true });
    /* Tocar no destaque abre o balão (no texto que eu escrevo, só se ele tiver nota, para não atrapalhar a digitação). */
    function destaqueNoPonto(e) {
        const area = e.target.closest?.('.cad-corpo [data-alvo]');
        if (!area || state.revisao || !getSelection()?.isCollapsed) return '';
        const c = caretEm(e.clientX, e.clientY);
        if (!c || !area.contains(c.startContainer)) return '';
        const pos = deslocamento(area, c.startContainer, c.startOffset), editor = area.matches('[data-editor]');
        const f = C.faixas(appData, area.dataset.alvo, area.textContent).filter(x => !x.soNota && x.de <= pos && pos < x.ate && (!editor || x.nota)).sort((p, q) => (p.ate - p.de) - (q.ate - q.de))[0];
        return f?.id || '';
    }
    function irParaDestaque(id) {
        const r = rangeDoDestaque(id);
        if (!r) return showToast('Não achei esse trecho no caderno agora.', true);
        (r.startContainer.nodeType === 1 ? r.startContainer : r.startContainer.parentElement).scrollIntoView({ block: 'center', behavior: 'smooth' });
        setTimeout(() => abrirBalao(id), 450);
    }
    /* Painel "Minhas marcações": todos os destaques deste caderno, filtro por cor e "só com nota"; tocar leva ao trecho. */
    function painelMarcacoes(a) {
        const filtro = { cor: '', soComNota: false };
        const node = UI.modal('cadMarcacoes', 'Minhas marcações', '<div class="cad-mc"></div>', '', true), root = node.querySelector('.cad-mc');
        const desenhar = () => {
            const lista = C.marcacoes(appData, alvosDe(a), filtro).filter(d => areaDoAlvo(d.alvo));
            root.innerHTML = `<div class="cad-mc-filtro" role="group" aria-label="Filtrar marcações"><button type="button" class="qg-pill${filtro.cor ? '' : ' on'}" data-mc-cor="" aria-pressed="${!filtro.cor}">Todas</button>${Object.entries(C.CORES).map(([c, [nome, fundo]]) => `<button type="button" class="qg-pill${filtro.cor === c ? ' on' : ''}" data-mc-cor="${c}" aria-pressed="${filtro.cor === c}"><i class="cad-mc-bola" style="--m:${fundo}"></i>${nome}</button>`).join('')}<button type="button" class="qg-pill${filtro.soComNota ? ' on' : ''}" data-mc-nota aria-pressed="${filtro.soComNota}">${B.ph('file-text')} Só com nota</button></div>${lista.length ? `<ol class="cad-mc-lista">${lista.map(d => `<li><button type="button" data-mc-ir="${esc(d.id)}"><i class="cad-mc-bola" style="--m:${d.soNota ? 'transparent' : C.CORES[d.cor]?.[1] || 'transparent'}"></i><span><b>“${esc(trechoVisivel(d).slice(0, 200))}${trechoVisivel(d).length > 200 ? '…' : ''}”</b>${d.nota ? `<small>${B.ph('file-text')} ${esc(d.nota.slice(0, 240))}${d.nota.length > 240 ? '…' : ''}</small>` : ''}</span></button></li>`).join('')}</ol>` : `<p class="qg-muted">${filtro.cor || filtro.soComNota ? 'Nada com esse filtro.' : 'Ainda não há marcações neste caderno. Selecione um trecho para marcar ou anotar.'}</p>`}`;
            B.hydrate(root);
        };
        root.addEventListener('click', e => {
            const b = e.target.closest('button');
            if (!b) return;
            if (b.dataset.mcIr) { node.close(); return irParaDestaque(b.dataset.mcIr); }
            if ('mcCor' in b.dataset) filtro.cor = b.dataset.mcCor;
            else if ('mcNota' in b.dataset) filtro.soComNota = !filtro.soComNota;
            desenhar();
        });
        desenhar();
    }
    /* Trecho de um bloco (parágrafo) dentro da área, para prender uma nota sem cor. */
    function trechoDoBloco(area, bloco) {
        const texto = bloco.textContent, quote = texto.trim().slice(0, 1500);
        return quote ? { alvo: area.dataset.alvo, quote, offset: (bloco === area ? 0 : deslocamento(area, bloco, 0)) + texto.indexOf(quote) } : null;
    }
    function ultimoParagrafo(raiz = leituraAberta()) {
        const area = [...(raiz?.querySelectorAll('.cad-arquivo [data-alvo]') || [])].at(-1);
        if (!area) return null;
        const bloco = [...area.querySelectorAll('p, li')].filter(x => x.textContent.trim()).at(-1) || area;
        return trechoDoBloco(area, bloco);
    }
    function minhasViraNota(raiz) {
        const a = atual(), guardada = a?.nota && dados().notas.find(n => n.id === a.nota.id), texto = String(guardada?.texto || '').trim();
        if (!guardada || !temCode(a) || guardada.virouNota || !texto) return;
        const fim = ultimoParagrafo(raiz);
        if (!fim) return;
        try { window.KingAutoBackup?.snapshot?.('Caderno: Minhas notas vira nota presa'); } catch { /* a cópia é extra */ }
        const antes = structuredClone(dados());
        const d = C.prenderNota(appData, { id: `destaque-minhas-${guardada.id}`, ...fim, texto: texto.length > 4000 ? `${texto.slice(0, 3900)}\n… (o texto inteiro continua em Mais > Versões)` : texto });
        if (d) { guardada.virouNota = d.id; guardar(antes); }
    }
    /* Anotações antigas por seção viram nota presa ao primeiro parágrafo da seção (com cópia de segurança antes). */
    function migrarAnotacoes(raiz) {
        const areas = [...raiz.querySelectorAll('.cad-arquivo [data-alvo]')].filter(el => C.anotacao(appData, el.dataset.alvo));
        if (!areas.length) return;
        try { window.KingAutoBackup?.snapshot?.('Caderno: anotações das partes viram notas presas'); } catch { /* a cópia é extra */ }
        const antes = structuredClone(dados());
        for (const el of areas) {
            const p = [...el.querySelectorAll('p')].find(x => x.textContent.trim()) || [...el.querySelectorAll('li, h1, h2, h3, h4, blockquote')].find(x => x.textContent.trim()) || el;
            const t = trechoDoBloco(el, p);
            if (t) C.migrarAnotacao(appData, el.dataset.alvo, t);
        }
        guardar(antes);
    }
    /* Exportar: cada nota vai logo depois da parte, com o trecho. */
    function notasNaCopia(corpo, comoHtml) {
        for (const area of corpo.querySelectorAll('[data-alvo]')) {
            const notas = C.faixas(appData, area.dataset.alvo, area.textContent).filter(f => f.nota).sort((p, q) => p.de - q.de);
            if (!notas.length) continue;
            const bloco = document.createElement('div');
            bloco.className = 'cad-imp-anot';
            bloco.innerHTML = notas.map(f => { const d = C.destaquePorId(appData, f.id); return `<p>${comoHtml ? '<i>' : ''}Minha nota sobre “${esc((d?.quote || '').slice(0, 120))}${(d?.quote || '').length > 120 ? '…' : ''}”: ${esc(f.nota)}${comoHtml ? '</i>' : ''}</p>`; }).join('');
            area.after(bloco);
        }
    }
    const deslocamento = (el, no, off) => { const r = document.createRange(); r.selectNodeContents(el); r.setEnd(no, off); return r.toString().length; };
    function caretEm(x, y) {
        if (document.caretPositionFromPoint) { const p = document.caretPositionFromPoint(x, y); if (p) { const r = document.createRange(); r.setStart(p.offsetNode, p.offset); return r; } }
        return document.caretRangeFromPoint?.(x, y) || null;
    }
    /* Flashcards: destaque não vira cartão sozinho. Só o botão "Virar flashcard" da barra da seleção cria. */
    const alvosDe = a => [a.nota ? `nota:${a.nota.id}` : '', `arq:${a.arquivo?.assunto || a.item?.id || a.topic.id}#`].filter(Boolean);
    let pedindoProntos = false;
    function contadorCartoes(a) {
        const n = window.KingFlashcards?.fromNotebook?.({ alvos: alvosDe(a), notebook: chaveDe(a) }) || 0;
        const F = window.KingFlashcards, assunto = a.arquivo?.assunto || '', novos = assunto && F?.ready ? F.ready(assunto).length : 0;
        // A lista de cartões prontos chega depois da tela: quando chegar, o botão aparece.
        if (assunto && F?.loadReady && !pedindoProntos) { pedindoProntos = true; F.loadReady().then(() => { const barraAtual = box.querySelector('.cad-barra'); if (barraAtual && state.sel && !barraAtual.querySelector('[data-cad="cartoes-prontos"]')) { barraAtual.querySelectorAll('.cad-fc-count').forEach(el => el.remove()); barraAtual.insertAdjacentHTML('afterbegin', contadorCartoes(atual() || a)); B.hydrate(barraAtual); } }); }
        const botao = novos ? `<button type="button" class="qg-pill cad-fc-count" data-cad="cartoes-prontos">${B.ph('plus')} Adicionar ${novos === 1 ? '1 cartão pronto' : `${novos} cartões prontos`}</button>` : '';
        return botao + (n ? `<button type="button" class="qg-pill cad-fc-count" data-cad="ver-cartoes">${B.ph('cards')} ${n === 1 ? '1 cartão vindo' : `${n} cartões vindos`} deste caderno</button>` : '');
    }

    /* ---------- barra flutuante da seleção: negrito, itálico, 4 cores, borracha, flashcard e IA ---------- */
    let flutuante = null;
    const ehToque = () => matchMedia('(pointer: coarse)').matches;
    function selecaoNoCaderno() {
        const sel = getSelection();
        if (!sel || sel.isCollapsed || !sel.rangeCount) return null;
        const range = sel.getRangeAt(0), no = range.commonAncestorContainer, el = (no.nodeType === 1 ? no : no.parentElement);
        const raiz = el?.closest('.cad-leitura');
        if (!raiz || !String(sel).trim()) return null;
        const alvoEl = el.closest('[data-alvo]') || el.closest('[data-editor]') || (range.startContainer.nodeType === 1 ? range.startContainer : range.startContainer.parentElement)?.closest('[data-alvo], [data-editor]');
        return alvoEl ? { sel, range, raiz, alvoEl, editor: !!alvoEl.closest('[data-editor]') } : null;
    }
    function mostrarBarra() {
        const s = selecaoNoCaderno();
        if (!s) return esconderBarra();
        if (!flutuante) {
            flutuante = document.createElement('div');
            flutuante.className = 'cad-flutua'; flutuante.setAttribute('role', 'toolbar'); flutuante.setAttribute('aria-label', 'Trecho selecionado'); flutuante.dataset.skip = '';
            flutuante.addEventListener('mousedown', e => e.preventDefault());
            flutuante.addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') e.preventDefault(); });
            flutuante.addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (b) acaoBarra(b.dataset.f); });
            document.body.append(flutuante);
        }
        flutuante.innerHTML = `${s.editor ? `<button type="button" data-f="bold" aria-label="Negrito" title="Negrito"><b>N</b></button><button type="button" data-f="italic" aria-label="Itálico" title="Itálico"><i>I</i></button><i class="cad-sep" aria-hidden="true"></i>` : ''}${Object.entries(C.CORES).map(([id, [nome, fundo]]) => `<button type="button" class="cad-cor" data-f="cor:${id}" style="--m:${fundo}" aria-label="Marca-texto ${nome}" title="Marca-texto ${nome}"></button>`).join('')}<button type="button" data-f="borracha" aria-label="Borracha: tira o destaque${s.editor ? ' e a formatação' : ''}" title="Borracha">${B.ph('x-circle')}</button><button type="button" class="cad-f-txt" data-f="anotar" title="Anotar neste trecho">${B.ph('note-pencil')}<span>Anotar</span></button><i class="cad-sep" aria-hidden="true"></i><button type="button" class="cad-f-txt" data-f="flash" title="Virar flashcard">${B.ph('cards')}<span>Flashcard</span></button><button type="button" class="cad-f-txt" data-f="explicar" title="Explicar melhor (IA)">${B.ph('sparkle')}<span>Explicar</span></button>`;
        B.hydrate(flutuante);
        const r = s.range.getBoundingClientRect(), w = flutuante.offsetWidth || 330, h = flutuante.offsetHeight || 44;
        // No toque, abaixo do trecho (o menu do próprio celular fica em cima).
        let top = ehToque() ? r.bottom + 12 : r.top - h - 10;
        if (top < 8) top = r.bottom + 12;
        if (top + h > innerHeight - 8) top = Math.max(8, r.top - h - 10);
        const left = Math.min(innerWidth - w - 8, Math.max(8, r.left + r.width / 2 - w / 2));
        flutuante.style.transform = `translate(${Math.round(left)}px, ${Math.round(top)}px)`;
    }
    function esconderBarra() { flutuante?.remove(); flutuante = null; }
    let quadro = 0;
    document.addEventListener('selectionchange', () => { cancelAnimationFrame(quadro); quadro = requestAnimationFrame(mostrarBarra); });
    addEventListener('scroll', () => { if (flutuante) mostrarBarra(); }, { passive: true, capture: true });
    function trechoDe(s) {
        const el = s.alvoEl, de = deslocamento(el, s.range.startContainer, s.range.startOffset), ate = el.contains(s.range.endContainer) ? deslocamento(el, s.range.endContainer, s.range.endOffset) : el.textContent.length;
        const quote = el.textContent.slice(de, ate);
        return { el, de, ate, quote: quote.trim(), off: de + quote.indexOf(quote.trim()) };
    }
    /* Página nova sem caderno ainda: marcar, virar flashcard ou pedir IA cria o caderno antes. */
    function alvoPronto(el) {
        if (el.dataset.alvo) return el.dataset.alvo;
        salvarAgora();
        const a = atual();
        if (!a?.nota) {
            const antes = structuredClone(dados()), nota = garantirNota(a);
            C.salvar(appData, nota.id, { texto: C.paraMarkdown(el) }, Date.now(), { sessao: state.sessao, janela: JANELA_VERSAO });
            if (!guardar(antes)) return '';
            el.dataset.alvo = `nota:${nota.id}`; marcarSalvo('Salvo'); trocarLista();
        }
        return el.dataset.alvo || `nota:${atual()?.nota?.id}`;
    }
    async function acaoBarra(f) {
        const s = selecaoNoCaderno();
        if (!s) return esconderBarra();
        if (f === 'bold' || f === 'italic') { document.execCommand(f); agendarSalvar(); return mostrarBarra(); }
        const t = trechoDe(s);
        if (!t.quote) return;
        if (f.startsWith('cor:') || f === 'borracha') {
            if (s.editor && timerSalvar) salvarAgora();
            const alvo = s.editor ? alvoPronto(t.el) : t.el.dataset.alvo;
            if (!alvo) return;
            const antes = structuredClone(dados());
            if (f === 'borracha') { C.apagarDestaques(appData, alvo, t.el.textContent, t.de, t.ate); if (s.editor) { document.execCommand('removeFormat'); agendarSalvar(); } }
            else { const ja = C.destaqueEm(appData, alvo, t.el.textContent, t.de, t.ate); if (ja) C.corDoDestaque(appData, ja.id, f.slice(4)); else C.destacar(appData, { alvo, quote: t.quote, offset: t.off, cor: f.slice(4), ctx: fraseDe(s, t) }); }
            getSelection().removeAllRanges(); esconderBarra();
            if (guardar(antes)) { pintar(s.raiz); }
            return;
        }
        if (f === 'anotar') {
            if (s.editor && timerSalvar) salvarAgora();
            const alvo = s.editor ? alvoPronto(t.el) : t.el.dataset.alvo;
            if (!alvo) return;
            const antes = structuredClone(dados());
            const d = C.destaqueEm(appData, alvo, t.el.textContent, t.de, t.ate) || C.destacar(appData, { alvo, quote: t.quote, offset: t.off, cor: 'amarelo', ctx: fraseDe(s, t) });
            getSelection().removeAllRanges(); esconderBarra();
            if (d && guardar(antes)) { pintar(s.raiz); abrirBalao(d.id, { focar: true }); }
            return;
        }
        const a = atual();
        if (f === 'flash') {
            // Frente: a frase com uma lacuna no lugar do trecho; verso: o trecho.
            const frase = fraseDe(s, t) || t.quote;
            const frente = frase.includes(t.quote) && frase.trim() !== t.quote ? frase.replace(t.quote, '_____') : `Explique: ${t.quote}`;
            esconderBarra(); getSelection().removeAllRanges();
            if (!window.KingFlashcards?.create) return showToast('Os flashcards não estão disponíveis agora.', true);
            return window.KingFlashcards.create({ deckId: a ? `t:${a.topic.id}` : '', front: frente.slice(0, 400), back: t.quote.slice(0, 800), label: a ? `Meu caderno: ${tituloDe(a)}`.slice(0, 100) : 'Meu caderno' });
        }
        if (f === 'explicar') { esconderBarra(); return pedirIa('explicar', { trecho: t.quote, depoisDe: t.el.closest('[data-editor]') ? blocoDe(s.range.endContainer, t.el) : null, onde: t.el.dataset.alvo && !s.editor ? { alvo: t.el.dataset.alvo, quote: t.quote, offset: t.off, ctx: fraseDe(s, t) } : null }); }
    }
    /* A frase fica dentro do parágrafo/item/célula do trecho: não junta texto de blocos vizinhos. */
    function fraseDe(s, t) {
        const no = s.range.startContainer, el0 = no.nodeType === 1 ? no : no.parentElement;
        const bloco = el0?.closest?.('p, li, td, th, h1, h2, h3, h4, blockquote, pre, div');
        const usar = bloco && t.el.contains(bloco) && bloco.contains(s.range.endContainer) ? bloco : t.el;
        const off = usar === t.el ? t.off : t.off - deslocamento(t.el, usar, 0);
        return window.KingFlashcardsCore?.sentenceAround?.(usar.textContent, t.quote, off) || '';
    }
    const blocoDe = (no, area) => { let n = no.nodeType === 1 ? no : no.parentElement; while (n && n.parentElement !== area) n = n.parentElement; return n; };

    /* ---------- IA só com o texto do caderno: entra como bloco "Feito pela IA" (editável e removível) ---------- */
    async function pedirIa(acao, { trecho = '', depoisDe = null, onde = null } = {}) {
        const a = atual();
        if (!a) return;
        if (timerSalvar) salvarAgora();
        const [parte] = await partesDe([a]);
        const fonte = C.fonteIa([parte]);
        if (!fonte.texto) return showToast('O caderno está vazio ou só tem imagem. Escreva o conteúdo antes: a IA não vai inventar.', true);
        const area = editorAberto();
        const NOMES = { explicar: 'Explicação (IA)', exemplo: 'Exemplo resolvido (IA)', resumir: 'Resumo em 5 linhas (IA)', perguntas: 'Perguntas de revisão (IA)' };
        if (!area) return temCode(a) ? iaComoNota(a, acao, NOMES[acao], { trecho, onde, texto: fonte.texto }) : undefined;
        const espera = document.createElement('div');
        espera.className = 'cad-ia-espera'; espera.contentEditable = 'false'; espera.dataset.skip = '';
        espera.innerHTML = `${B.ph('sparkle')} Pedindo ao Gemini, só com o texto deste caderno…`; B.hydrate(espera);
        if (depoisDe?.isConnected && area.contains(depoisDe)) depoisDe.after(espera); else area.append(espera);
        espera.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
        try {
            await window.kingGeminiReady;
            if (!window.kingGemini?.cadernoIa) throw new Error('A IA não está disponível agora. Entre na sua conta e tente de novo.');
            const resposta = await window.kingGemini.cadernoIa({ acao, trecho, texto: fonte.texto, subject: a.subject.subject, topic: tituloDe(a) });
            const tmp = document.createElement('div');
            tmp.innerHTML = C.blocoHtml('ia', NOMES[acao], htmlSeguro(C.render(resposta).html));
            B.hydrate(tmp);
            const bloco = tmp.firstElementChild;
            if (trecho) bloco.querySelector('.cad-bloco-corpo').insertAdjacentHTML('afterbegin', `<p><em>Sobre: “${esc(trecho.slice(0, 160))}${trecho.length > 160 ? '…' : ''}”</em></p>`);
            espera.replaceWith(bloco);
            formulasEditor(area);
            salvarAgora();
            if (!editorAberto()?.dataset.alvo) alvoPronto(area);
        } catch (erro) { espera.remove(); showToast(erro.message || 'A IA não respondeu agora.', true); }
    }

    /* Sem folha (caderno do Code): mostra a resposta da IA e oferece guardar como nota presa. */
    async function iaComoNota(a, acao, nome, { trecho, onde, texto }) {
        const node = UI.modal('cadIaNota', nome, `<div class="cad-ia-nota"><p class="qg-muted">${B.ph('sparkle')} Pedindo ao Gemini, só com o texto deste caderno…</p></div>`, '<button type="button" class="qg-btn light" data-close>Fechar</button><button type="button" class="qg-btn" data-ia-guardar disabled>Guardar como nota</button>', true);
        B.hydrate(node);
        let resposta = '';
        try {
            await window.kingGeminiReady;
            if (!window.kingGemini?.cadernoIa) throw new Error('A IA não está disponível agora. Entre na sua conta e tente de novo.');
            resposta = String(await window.kingGemini.cadernoIa({ acao, trecho, texto, subject: a.subject.subject, topic: tituloDe(a) }) || '').trim();
        } catch (erro) { if (node.isConnected) node.querySelector('.cad-ia-nota').innerHTML = `<p>${esc(erro.message || 'A IA não respondeu agora.')}</p>`; return; }
        if (!node.isConnected) return;
        const corpo = node.querySelector('.cad-ia-nota');
        corpo.innerHTML = `${trecho ? `<p><em>Sobre: “${esc(trecho.slice(0, 160))}${trecho.length > 160 ? '…' : ''}”</em></p>` : ''}<div class="markdown-cad">${htmlSeguro(C.render(resposta).html)}</div><p class="qg-muted">${onde ? 'Fica como nota presa a este trecho.' : 'Fica como nota presa ao fim do caderno.'}</p>`;
        B.hydrate(corpo); formulas(corpo);
        const botao = node.querySelector('[data-ia-guardar]');
        botao.disabled = !resposta;
        botao.addEventListener('click', () => {
            const antes = structuredClone(dados()), nota = `${nome}:\n${resposta}`;
            let d = null;
            if (onde) {
                const area = areaDoAlvo(onde.alvo), de = onde.offset, ate = onde.offset + onde.quote.length;
                d = (area && C.destaqueEm(appData, onde.alvo, area.textContent, de, ate)) || C.destacar(appData, { alvo: onde.alvo, quote: onde.quote, offset: onde.offset, cor: 'amarelo', ctx: onde.ctx });
                if (d) C.notaDoDestaque(appData, d.id, d.nota ? `${d.nota}\n\n${nota}` : nota);
            } else { const fim = ultimoParagrafo(); if (fim) d = C.prenderNota(appData, { ...fim, texto: nota }); }
            if (!d) return showToast('Não achei onde prender a nota agora.', true);
            node.close();
            if (guardar(antes)) { pintar(leituraAberta()); mostrarDesfazer('Guardado como nota.', () => { appData.cadernosRevisao = antes; guardar(); pintar(leituraAberta()); }); }
        });
    }

    /* ---------- salvar ---------- */
    let salvandoAqui = false;
    function guardar(antes) {
        salvandoAqui = true;
        try { saveAppData(); return true; }
        catch { if (antes) appData.cadernosRevisao = antes; showToast('Não foi possível salvar. Libere espaço e tente de novo.', true); return false; }
        finally { salvandoAqui = false; }
    }
    function aviso(texto, erro) { state.msg = texto; const p = box.querySelector('.cad-msg'); if (p) p.textContent = texto; else if (texto) showToast(texto, erro); }

    /* ---------- caneta (S Pen): só pointerType "pen" escreve; o dedo continua rolando; a palma é ignorada ---------- */
    const CAN = C.CANETA, SVGNS = 'http://www.w3.org/2000/svg';
    const caneta = { on: false, ferramenta: 'caneta', cor: { caneta: CAN.caneta[0], marca: CAN.marca[0] }, esp: CAN.espessuras[1], ativo: null, dedo: null, inercia: 0 };
    let barraCaneta = null;
    const areasTinta = raiz => [...(raiz || box).querySelectorAll('.cad-corpo [data-alvo], .cad-corpo [data-editor]')];
    const blocosDe = area => [...area.children].filter(el => !el.matches('[data-skip], .cad-ia-espera'));
    function camada(area) {
        const pai = area.parentElement;
        pai.classList.add('cad-com-tinta');
        let svg = [...pai.children].find(el => el.__area === area);
        if (!svg) { svg = document.createElementNS(SVGNS, 'svg'); svg.setAttribute('class', 'cad-tinta'); svg.setAttribute('aria-hidden', 'true'); svg.__area = area; pai.appendChild(svg); }
        return svg;
    }
    function geometria(area) {
        const ra = area.getBoundingClientRect(), blocos = blocosDe(area);
        return { ra, blocos, ass: blocos.map(b => C.assinatura(b.textContent)), tops: blocos.map(b => b.getBoundingClientRect().top - ra.top) };
    }
    // Onde cada traço aparece agora: escala pela largura atual e desce junto com o bloco dele.
    const posicao = (t, g) => { const i = C.blocoDoTraco(t.ancora, g.ass); return { s: g.ra.width / t.w, dy: i >= 0 ? g.tops[i] : 0 }; };
    function desenharTinta(area) {
        if (!area?.isConnected) return;
        const alvo = area.dataset.alvo, lista = alvo ? C.tracos(appData, alvo) : [];
        let svg = [...area.parentElement.children].find(el => el.__area === area);
        if (!lista.length && !caneta.on) { svg?.remove(); return; }
        svg = camada(area);
        const g = geometria(area), rp = area.parentElement.getBoundingClientRect();
        svg.style.left = `${g.ra.left - rp.left}px`; svg.style.top = `${g.ra.top - rp.top}px`;
        svg.setAttribute('width', g.ra.width); svg.setAttribute('height', g.ra.height); svg.setAttribute('viewBox', `0 0 ${g.ra.width} ${g.ra.height}`);
        svg.innerHTML = lista.map(t => { const { s, dy } = posicao(t, g); return `<path data-traco="${esc(t.id)}"${t.tipo === 'marca' ? ' class="marca"' : ''} d="${C.caminho(t.pts, s, 0, dy)}" stroke="${t.cor}" stroke-width="${Math.round(C.largura(t) * s * 10) / 10}"/>`; }).join('');
    }
    let quadroTinta = 0;
    const redesenharTinta = () => { cancelAnimationFrame(quadroTinta); quadroTinta = requestAnimationFrame(() => areasTinta().forEach(desenharTinta)); };
    const observaTamanho = 'ResizeObserver' in window ? new ResizeObserver(redesenharTinta) : null;
    function ligarTinta(raiz) {
        for (const area of areasTinta(raiz)) { observaTamanho?.observe(area); desenharTinta(area); if (caneta.on && area.matches('[data-editor]')) area.contentEditable = 'false'; }
        if (caneta.on) mostrarBarraCaneta();
    }

    function ligarCaneta(on) {
        caneta.on = on;
        if (timerSalvar) salvarAgora();
        esconderBarra(); fecharMenu();
        box.classList.toggle('cad-canetando', on);
        // Com a caneta ligada o teclado não abre ao tocar a folha; ao desligar, volta a escrever digitando.
        box.querySelectorAll('[data-editor]').forEach(ed => { ed.contentEditable = on ? 'false' : 'true'; });
        box.querySelectorAll('[data-caneta]').forEach(b => b.setAttribute('aria-pressed', String(on)));
        if (on) mostrarBarraCaneta(); else { barraCaneta?.remove(); barraCaneta = null; }
        areasTinta().forEach(desenharTinta);
    }
    function mostrarBarraCaneta() {
        if (!barraCaneta?.isConnected) { barraCaneta = document.createElement('div'); barraCaneta.className = 'cad-canetas'; barraCaneta.setAttribute('role', 'toolbar'); barraCaneta.setAttribute('aria-label', 'Caneta'); box.append(barraCaneta); }
        const f = caneta.ferramenta, cores = f === 'borracha' ? [] : CAN[f];
        barraCaneta.innerHTML = `<div class="cad-can-grupo">${[['caneta', 'pencil-simple', 'Caneta'], ['marca', 'bookmark-simple', 'Marca-texto'], ['borracha', 'x-circle', 'Borracha']].map(([id, ic, nome]) => `<button type="button" data-can-f="${id}" aria-pressed="${f === id}" title="${nome}">${B.ph(ic)}<span>${nome}</span></button>`).join('')}</div>
            ${cores.length ? `<div class="cad-can-grupo" role="group" aria-label="Cor">${cores.map(c => `<button type="button" class="cad-can-cor${f === 'marca' ? ' marca' : ''}" data-can-cor="${c}" aria-pressed="${caneta.cor[f] === c}" style="--c:${c}" title="Cor"><span class="sr-only">Cor ${c}</span></button>`).join('')}</div>
            <div class="cad-can-grupo" role="group" aria-label="Espessura">${CAN.espessuras.map(n => `<button type="button" class="cad-can-esp" data-can-esp="${n}" aria-pressed="${caneta.esp === n}" title="Espessura ${n}"><i style="--e:${n * 2}px"></i><span class="sr-only">Espessura ${n}</span></button>`).join('')}</div>` : ''}
            <div class="cad-can-grupo"><button type="button" data-can="desfazer" title="Desfazer o último traço">${B.ph('arrow-counter-clockwise')}<span>Desfazer</span></button><button type="button" data-can="transcrever" title="Transcrever a letra com IA">${B.ph('sparkle')}<span>Transcrever</span></button><button type="button" data-can="fechar" title="Fechar a caneta">${B.ph('x')}<span>Fechar</span></button></div>
            <small class="cad-can-dica">Só a caneta escreve. O dedo rola a página.</small>`;
        B.hydrate(barraCaneta);
    }
    const alvosComTinta = () => areasTinta().map(a => a.dataset.alvo).filter(Boolean);
    function cliqueCaneta(e) {
        const b = e.target.closest('[data-can-f], [data-can-cor], [data-can-esp], [data-can]');
        if (!b || !barraCaneta?.contains(b)) return false;
        if (b.dataset.canF) caneta.ferramenta = b.dataset.canF;
        else if (b.dataset.canCor) caneta.cor[caneta.ferramenta] = b.dataset.canCor;
        else if (b.dataset.canEsp) caneta.esp = Number(b.dataset.canEsp);
        else if (b.dataset.can === 'fechar') { ligarCaneta(false); return true; }
        else if (b.dataset.can === 'desfazer') { const antes = structuredClone(dados()); if (C.desfazerTraco(appData, alvosComTinta()) && guardar(antes)) areasTinta().forEach(desenharTinta); return true; }
        else if (b.dataset.can === 'transcrever') { transcrever(); return true; }
        mostrarBarraCaneta();
        return true;
    }

    /* Ponteiros: caneta desenha; dedo rola (com um pouco de embalo); toque enquanto a caneta escreve é palma e não faz nada. */
    const areaDoToque = alvo => alvo.closest?.('.cad-corpo [data-alvo], .cad-corpo [data-editor]') || alvo.closest?.('.cad-corpo .cad-folha, .cad-corpo .cad-sec')?.querySelector('[data-alvo], [data-editor]') || null;
    function rolador(el) {
        for (let n = el; n && n !== document.body; n = n.parentElement) { const st = getComputedStyle(n); if (/(auto|scroll)/.test(st.overflowY) && n.scrollHeight > n.clientHeight + 2) return n; }
        return document.scrollingElement || document.documentElement;
    }
    const pressao = e => e.pressure > 0 ? e.pressure : 0.5;
    function pontoNa(e, a) { return [e.clientX - a.g.ra.left, e.clientY - a.g.ra.top - a.base, pressao(e)]; }
    function apagarEm(area, e) {
        const g = geometria(area), x = e.clientX - g.ra.left, y = e.clientY - g.ra.top, alvo = area.dataset.alvo;
        if (!alvo) return;
        for (const t of C.tracos(appData, alvo)) {
            const { s, dy } = posicao(t, g), raio = Math.max(10, C.largura(t) * s / 2 + 6);
            if (t.pts.some(([px, py]) => Math.hypot(px * s - x, py * s + dy - y) < raio)) { C.apagarTraco(appData, t.id); caneta.ativo.apagou++; }
        }
        if (caneta.ativo.apagou) desenharTinta(area);
    }
    box.addEventListener('pointerdown', e => {
        if (!caneta.on) return;
        cancelAnimationFrame(caneta.inercia);
        if (e.pointerType === 'pen') {
            const area = areaDoToque(e.target);
            if (!area) return;
            e.preventDefault(); e.stopPropagation();
            caneta.dedo = null;
            try { area.setPointerCapture(e.pointerId); } catch { /* sem captura */ }
            if (caneta.ferramenta === 'borracha') { caneta.ativo = { borracha: true, area, id: e.pointerId, antes: structuredClone(dados()), apagou: 0 }; apagarEm(area, e); return; }
            const g = geometria(area), y = e.clientY - g.ra.top;
            let i = -1;
            g.tops.forEach((top, k) => { if (top <= y + 1) i = k; });
            const svg = camada(area), tipo = caneta.ferramenta, ao = document.createElementNS(SVGNS, 'path');
            if (tipo === 'marca') ao.setAttribute('class', 'marca');
            ao.setAttribute('stroke', caneta.cor[tipo]);
            svg.append(ao);
            caneta.ativo = { area, id: e.pointerId, g, i, base: i >= 0 ? g.tops[i] : 0, tipo, cor: caneta.cor[tipo], esp: caneta.esp, path: ao, pts: [] };
            caneta.ativo.pts.push(pontoNa(e, caneta.ativo));
            tracarAoVivo();
            return;
        }
        if (e.pointerType === 'touch' && e.target.closest('.cad-corpo')) {
            if (caneta.ativo) { e.preventDefault(); return; }
            caneta.dedo = { id: e.pointerId, y: e.clientY, t: performance.now(), v: 0, rolar: rolador(e.target) };
        }
    }, { capture: true });
    function tracarAoVivo() {
        const a = caneta.ativo, p = a.pts, media = p.reduce((s, x) => s + x[2], 0) / p.length;
        a.path.setAttribute('d', C.caminho(p, 1, 0, a.base));
        a.path.setAttribute('stroke-width', a.tipo === 'marca' ? a.esp * 4 : Math.round(a.esp * (0.6 + 0.8 * media) * 10) / 10);
    }
    box.addEventListener('pointermove', e => {
        const a = caneta.ativo;
        if (a && e.pointerId === a.id) {
            e.preventDefault();
            if (a.borracha) return apagarEm(a.area, e);
            const juntos = e.getCoalescedEvents?.();
            for (const ev of juntos?.length ? juntos : [e]) a.pts.push(pontoNa(ev, a));
            return tracarAoVivo();
        }
        const d = caneta.dedo;
        if (d && e.pointerId === d.id && !a) {
            const agora = performance.now(), dy = e.clientY - d.y;
            d.rolar.scrollBy(0, -dy);
            d.v = dy / Math.max(1, agora - d.t); d.y = e.clientY; d.t = agora;
        }
    }, { capture: true });
    function soltar(e) {
        const a = caneta.ativo;
        if (a && e.pointerId === a.id) {
            caneta.ativo = null;
            if (a.borracha) { if (a.apagou && !guardar(a.antes)) desenharTinta(a.area); return; }
            if (e.type === 'pointercancel' && a.pts.length < 3) { a.path.remove(); return; }
            const alvo = a.area.dataset.alvo || (a.area.matches('[data-editor]') ? alvoPronto(a.area) : '');
            if (!alvo) { a.path.remove(); return; }
            const antes = structuredClone(dados()), bloco = a.i >= 0 ? a.g.blocos[a.i] : null;
            C.addTraco(appData, { alvo, ancora: { i: a.i, txt: bloco?.textContent || '' }, w: a.g.ra.width, tipo: a.tipo, cor: a.cor, esp: a.esp, pts: a.pts });
            guardar(antes);
            desenharTinta(a.area);
            return;
        }
        const d = caneta.dedo;
        if (d && e.pointerId === d.id) {
            caneta.dedo = null;
            if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
            let v = d.v * 16;
            const passo = () => { if (Math.abs(v) < 0.5) return; d.rolar.scrollBy(0, -v); v *= 0.94; caneta.inercia = requestAnimationFrame(passo); };
            if (performance.now() - d.t < 80) caneta.inercia = requestAnimationFrame(passo);
        }
    }
    box.addEventListener('pointerup', soltar, { capture: true });
    box.addEventListener('pointercancel', soltar, { capture: true });

    /* Transcrever (IA): lê a letra da caneta numa imagem e mostra antes de entrar no caderno; o desenho continua. */
    function imagemDaTinta(area) {
        const svg = [...area.parentElement.children].find(el => el.__area === area);
        const paths = svg ? [...svg.querySelectorAll('path:not(.marca)')] : [];
        if (!paths.length) return null;
        let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
        for (const p of paths) { const b = p.getBBox(); x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); }
        const m = 16, esc2 = Math.min(2, 2000 / Math.max(1, x1 - x0 + m * 2, y1 - y0 + m * 2));
        const cv = document.createElement('canvas');
        cv.width = Math.ceil((x1 - x0 + m * 2) * esc2); cv.height = Math.ceil((y1 - y0 + m * 2) * esc2);
        const ctx = cv.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.setTransform(esc2, 0, 0, esc2, (m - x0) * esc2, (m - y0) * esc2);
        ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (const p of paths) { ctx.strokeStyle = '#111'; ctx.lineWidth = Number(p.getAttribute('stroke-width')) || 2; ctx.stroke(new Path2D(p.getAttribute('d'))); }
        return cv.toDataURL('image/png').split(',')[1];
    }
    async function transcrever() {
        const a = atual();
        const areas = areasTinta().filter(ar => ar.dataset.alvo && C.tracos(appData, ar.dataset.alvo).some(t => t.tipo === 'caneta'));
        if (!a || !areas.length) return showToast('Escreva algo com a caneta primeiro.', true);
        const fonte = areas.find(ar => ar.matches('[data-editor]')) || areas[0], base64 = imagemDaTinta(fonte);
        if (!base64) return showToast('Escreva algo com a caneta primeiro.', true);
        showToast('Lendo sua letra…');
        let texto = '';
        try {
            await window.kingGeminiReady;
            if (!window.kingGemini?.cadernoTranscrever) throw new Error('A IA não está disponível agora. Entre na sua conta e tente de novo.');
            texto = await window.kingGemini.cadernoTranscrever({ base64, mimeType: 'image/png', subject: a.subject.subject, topic: tituloDe(a) });
        } catch (erro) { return showToast(erro.message || 'A IA não respondeu agora.', true); }
        previaTranscricao(texto, fonte);
    }
    function previaTranscricao(texto, fonte) {
        const node = UI.modal('cadTranscrever', 'Transcrição da sua letra', `<p class="qg-muted">Confira e corrija antes de colocar no caderno. O desenho original continua na página.</p><textarea class="qg-input cad-transcricao" rows="8" data-transcricao>${esc(texto)}</textarea>`, '<button type="button" class="qg-btn light" data-close>Cancelar</button><button type="button" class="qg-btn" data-ok>Colocar no caderno</button>');
        node.querySelector('[data-ok]').addEventListener('click', () => {
            const final = node.querySelector('[data-transcricao]').value.trim();
            node.close();
            if (final) inserirTranscricao(final, fonte);
        });
    }
    function inserirTranscricao(texto, fonte) {
        const area = editorAberto();
        if (!area) return;
        // Entra logo abaixo do bloco onde a caneta escreveu (ou no fim, se a letra estava no caderno em arquivo).
        let depois = null;
        if (fonte === area) {
            const g = geometria(area), meus = C.tracos(appData, area.dataset.alvo).filter(t => t.tipo === 'caneta');
            const idx = Math.max(-1, ...meus.map(t => C.blocoDoTraco(t.ancora, g.ass)));
            depois = idx >= 0 ? g.blocos[idx] : null;
        }
        const tmp = document.createElement('div');
        tmp.innerHTML = htmlSeguro(C.render(texto).html);
        const nos = [...tmp.childNodes];
        if (depois) depois.after(...nos); else area.append(...nos);
        salvarAgora();
        formulasEditor(area);
        areasTinta().forEach(desenharTinta);
        showToast('Transcrição colocada no caderno.');
    }

    /* ---------- painel do assunto (recolhível): memória, próxima revisão, tempo, erros, cartões e treino ---------- */
    const Memoria = window.KingMemoriaCore;
    function painelHtml(a) {
        const topic = a.topic, rev = window.KingRevisoes;
        const forca = Memoria?.strength ? Memoria.strength(topic, { reviews: appData.revisoesItems || [], history: appData.historyItems || [], cards: window.KingFlashcardsCore?.contacts?.(appData) }) : null;
        const proxima = Memoria?.due ? Memoria.due(topic, (appData.revisoesItems || []).map(item => rev?.dueOf ? { ...item, dataAlvo: rev.dueOf(item) } : item)) : '';
        const segundos = Check?.stats ? Check.stats(appData.historyItems || [], a.subject, topic).seconds : 0;
        const erros = (appData.cadernoErrosItems || []).filter(e => String(e.topicId || '') === String(topic.id));
        const abertos = erros.filter(e => e.status !== 'dominado');
        const cartoes = window.KingFlashcards?.fromNotebook?.({ alvos: alvosDe(a), notebook: chaveDe(a) }) || 0;
        const faixa2 = forca == null ? '' : Memoria.band?.(forca) || '';
        const tempo = segundos >= 60 ? UI.hm(segundos) : 'menos de 1 min';
        const resumo = `${forca == null ? 'Memória: depois do 1º estudo' : `Memória ${forca}%`}${proxima ? ` · próxima revisão ${UI.br(proxima)}` : ''}`;
        return `<details class="cad-painel"${state.painelAberto ? ' open' : ''}><summary data-cad="painel">${B.ph('brain')} <b>Painel do assunto</b><span class="qg-muted">${esc(resumo)}</span>${B.ph('caret-down')}</summary>
            <div class="cad-painel-grade">
                <div class="cad-painel-n ${faixa2}"><small>Memória</small><b>${forca == null ? '–' : `${forca}%`}</b></div>
                <div class="cad-painel-n"><small>Próxima revisão</small><b>${proxima ? UI.br(proxima) : '–'}</b></div>
                <div class="cad-painel-n"><small>Tempo estudado</small><b>${esc(tempo)}</b></div>
                <div class="cad-painel-n"><small>Cartões deste caderno</small><b>${cartoes}</b></div>
            </div>
            <section class="cad-painel-erros"><h3>${B.ph('x-circle')} Erros deste assunto <span class="qg-muted">${abertos.length} abertos · ${erros.length - abertos.length} superados</span></h3>
                ${abertos.length ? `<ul>${abertos.slice(0, 5).map(e => `<li><button type="button" class="qs-link" data-erro="${esc(e.id)}">${esc(String(e.questao || e.origem || 'Erro registrado').replace(/\s+/g, ' ').slice(0, 90))}</button></li>`).join('')}</ul>` : '<p class="qg-muted">Nenhum erro aberto neste assunto.</p>'}
                ${erros.length ? '<button type="button" class="qs-link" data-cad="erros-todos">Ver todos no Caderno de Erros</button>' : ''}</section>
            <div class="qg-row cad-painel-acoes"><button type="button" class="qg-btn" data-cad="treinar">${B.ph('lightning')} Treinar questões deste assunto</button>${cartoes ? `<button type="button" class="qg-btn light" data-cad="ver-cartoes">${B.ph('cards')} Ver os cartões</button>` : ''}<button type="button" class="qg-btn light" data-cad="flash">${B.ph('cards')} Criar cartões</button></div>
        </details>`;
    }

    /* ---------- [[ligações]] entre cadernos e "Citado em" ---------- */
    function citadoHtml(a) {
        const quem = C.citadoEm(appData, chaveDe(a)).filter(n => n.id !== a.nota?.id).map(n => C.porChave(appData, C.chaveDaNota(n), opcoes())).filter(Boolean);
        if (!quem.length) return '';
        return `<section class="cad-citado" aria-label="Citado em"><h2>${B.ph('arrow-left')} Citado em</h2><div>${quem.map(x => `<button type="button" class="cad-recente" data-abrir="${esc(x.chave)}" ${window.KingMaterias?.color(x.subject) || ''}>${B.icon(x.subject.subject, 22)}<span><b>${esc(tituloDe(x))}</b><small>${esc(x.subject.subject)} · ${esc(x.topic.nome)}</small></span></button>`).join('')}</div></section>`;
    }
    // Ao digitar "[[" abre a lista de assuntos (qualquer matéria); escolher vira um chip ligado ao caderno.
    function conferirLink(area) {
        const sel = getSelection();
        if (!sel?.rangeCount || !sel.isCollapsed) return;
        const no = sel.anchorNode;
        if (!no || no.nodeType !== 3 || !area.contains(no)) return;
        const antes = no.textContent.slice(0, sel.anchorOffset), m = antes.match(/\[\[([^\]\n[]{0,40})$/);
        if (!m) { if (menu?.dataset.tipo === 'link') fecharMenu(); return; }
        const termo = UI.norm(m[1]), atualChave = state.sel;
        const linhas = arvore().flatMap(mt => mt.conteudos.flatMap(c => c.linhas)).filter(x => x.chave !== atualChave);
        const lista = linhas.map(x => ({ x, nome: x.item ? x.item.nome : x.topic.nome })).filter(({ x, nome }) => !termo || UI.norm(`${nome} ${x.topic.nome} ${x.subject.subject}`).includes(termo))
            .sort((p, q) => Number(UI.norm(q.nome).startsWith(termo)) - Number(UI.norm(p.nome).startsWith(termo)) || Number(q.x.tem) - Number(p.x.tem)).slice(0, 8);
        if (!lista.length) { if (menu?.dataset.tipo === 'link') fecharMenu(); return; }
        const r = sel.getRangeAt(0).getBoundingClientRect();
        if (!menu) { menu = document.createElement('div'); menu.className = 'cad-menu'; menu.setAttribute('role', 'listbox'); menu.dataset.skip = ''; document.body.append(menu); menu.addEventListener('mousedown', e => e.preventDefault()); menu.addEventListener('click', e => { const b = e.target.closest('[data-item]'); if (b) escolher(b.dataset.item); }); }
        menu.dataset.tipo = 'link'; menu.setAttribute('aria-label', 'Ligar a outro caderno');
        menu._link = { no, fim: sel.anchorOffset, ini: sel.anchorOffset - m[0].length, lista: lista.map(({ x, nome }) => ({ chave: x.chave, nome })) };
        menu.innerHTML = `<p class="cad-menu-titulo">Ligar a outro caderno</p>${lista.map(({ x, nome }, i) => `<button type="button" role="option" data-item="link:${i}" class="${i === 0 ? 'on' : ''}" aria-selected="${i === 0}">${B.icon(x.subject.subject, 20)}<span><b>${esc(nome)}</b><small>${esc(x.subject.subject)} · ${esc(x.topic.nome)}${x.tem ? ' · tem caderno' : ''}</small></span></button>`).join('')}`;
        B.hydrate(menu);
        const top = Math.min(innerHeight - 320, r.bottom + 6), left = Math.min(innerWidth - 270, Math.max(8, r.left));
        menu.style.transform = `translate(${Math.round(left)}px, ${Math.round(Math.max(8, top))}px)`;
    }
    function escolherLink(i) {
        const info = menu?._link, alvo = info?.lista[Number(i)], area = editorAberto();
        fecharMenu();
        if (!info || !alvo || !area || !info.no.isConnected) return;
        const r = document.createRange();
        r.setStart(info.no, Math.max(0, info.ini)); r.setEnd(info.no, Math.min(info.no.textContent.length, info.fim));
        r.deleteContents();
        const chip = document.createElement('a');
        Object.assign(chip, { className: 'cad-link', href: '#', textContent: alvo.nome });
        chip.dataset.link = alvo.chave; chip.contentEditable = 'false';
        const depois = document.createTextNode(' ');
        r.insertNode(depois); r.insertNode(chip);
        const c = document.createRange(); c.setStartAfter(depois); c.collapse(true); getSelection().removeAllRanges(); getSelection().addRange(c);
        area.focus();
        agendarSalvar();
    }

    /* ---------- modo revisão: só títulos e perguntas à vista; o resto abre parte por parte; marcações viram lacunas ---------- */
    const revisaoTopoHtml = () => `<div class="cad-rev-topo" role="status">${B.ph('eye-slash')}<p><b>Modo revisão.</b> Tente responder às perguntas antes de abrir cada parte. As partes marcadas aparecem como lacunas: toque para ver.</p><span class="cad-rev-conta" data-rev-conta></span><button type="button" class="qs-link" data-rev-tudo>Mostrar tudo</button></div>`;
    const revisaoFimHtml = () => `<section class="cad-rev-fim" aria-label="Como foi a revisão"><h2>Como foi?</h2><p class="qg-muted">Conta como revisão, igual à Sessão do dia: a Memória sobe e a próxima revisão é marcada.</p><div class="qg-row cad-notas">${botoesNota()}</div></section>`;
    function lacunas(area) {
        const alvo = area.dataset.alvo;
        if (!alvo) return;
        const faixas = C.faixas(appData, alvo, area.textContent).sort((p, q) => q.de - p.de);
        for (const f of faixas) {
            const r = faixa(area, f.de, f.ate);
            if (!r) continue;
            const m = document.createElement('mark');
            m.className = 'cad-lacuna'; m.tabIndex = 0; m.setAttribute('role', 'button'); m.setAttribute('aria-label', 'Lacuna: toque para ver');
            try { m.append(r.extractContents()); r.insertNode(m); } catch { /* trecho que cruza blocos: fica visível */ }
        }
    }
    function agrupar(container) {
        let parte = null;
        for (const no of [...container.childNodes]) {
            const el = no.nodeType === 1 ? no : null;
            if (el?.matches('.cad-cornell')) { parte = null; agrupar(el); continue; }
            if (el && C.visivelNaRevisao(el.tagName, el.dataset.bloco)) { parte = null; continue; }
            if (!el && !no.textContent.trim()) { if (parte) parte.lastChild.append(no); continue; }
            if (!parte) {
                parte = document.createElement('div');
                parte.className = 'cad-rev-parte';
                parte.innerHTML = '<button type="button" class="cad-rev-mostrar" data-rev-mostrar aria-expanded="false">Mostrar esta parte</button><div class="cad-rev-conteudo" hidden></div>';
                container.insertBefore(parte, no);
            }
            parte.lastChild.append(no);
        }
    }
    function prepararRevisao(raiz) {
        for (const area of raiz.querySelectorAll('.cad-corpo [data-alvo]')) { lacunas(area); agrupar(area); }
        contarPartes();
    }
    function contarPartes() {
        const todas = box.querySelectorAll('.cad-rev-parte'), abertas = box.querySelectorAll('.cad-rev-parte.aberta');
        const conta = box.querySelector('[data-rev-conta]');
        if (conta) conta.textContent = todas.length ? `${abertas.length} de ${todas.length} partes abertas` : 'Nada para esconder: só títulos e perguntas';
    }
    function abrirParte(parte) {
        if (!parte || parte.classList.contains('aberta')) return;
        parte.classList.add('aberta');
        parte.querySelector('.cad-rev-conteudo').hidden = false;
        parte.querySelector('[data-rev-mostrar]')?.remove();
    }
    function cliqueRevisao(e) {
        if (!state.revisao) return false;
        let lac = e.target.closest('mark.cad-lacuna');
        while (lac?.parentElement?.closest('mark.cad-lacuna')) lac = lac.parentElement.closest('mark.cad-lacuna');
        if (lac) { lac.classList.toggle('vista'); lac.setAttribute('aria-label', lac.classList.contains('vista') ? 'Lacuna aberta' : 'Lacuna: toque para ver'); return true; }
        const mostrar = e.target.closest('[data-rev-mostrar]');
        if (mostrar) { abrirParte(mostrar.closest('.cad-rev-parte')); contarPartes(); return true; }
        if (e.target.closest('[data-rev-tudo]')) { box.querySelectorAll('.cad-rev-parte').forEach(abrirParte); contarPartes(); return true; }
        const nota = e.target.closest('.cad-rev-fim [data-nota]')?.dataset.nota, a = atual();
        if (nota && a) { registrarRevisao(a, nota); return true; }
        return false;
    }
    box.addEventListener('keydown', e => {
        if (state.revisao && (e.key === 'Enter' || e.key === ' ') && e.target.matches?.('mark.cad-lacuna')) { e.preventDefault(); e.target.click(); }
    });

    /* ---------- tela ---------- */
    async function render() {
        if (!document.getElementById('caderno-revisao')?.classList.contains('active')) return;
        if (box.contains(document.activeElement) && document.activeElement.matches('[data-editor], textarea, input[type=search]')) return;
        if (timerSalvar) salvarAgora();
        if (!indice) await carregarIndice();
        migrarUmaVez();
        const a = atual();
        if (!a) { state.painel = 'lista'; partesArquivo = null; }
        esconderBarra(); fecharMenu();
        box.innerHTML = `${avisoMigracao()}${avisoLixeira()}<div class="cad-layout painel-${state.painel}${state.foco ? ' foco' : ''}"><aside class="cad-lista">${listaHtml()}</aside><button type="button" class="cad-seta" data-cad-expandir aria-pressed="${ajuste.expandido}" aria-label="${ajuste.expandido ? 'Abrir' : 'Fechar'} a lista de cadernos" title="${ajuste.expandido ? 'Abrir' : 'Fechar'} a lista"></button><main class="cad-leitura">${a ? leituraHtml(a) : `<div class="cad-boasvindas"><h1>Caderno de Revisão</h1><p class="qg-muted">Um caderno para cada assunto do seu checklist. Toque em qualquer assunto na lista: a página abre na hora e o caderno é criado quando você começa a escrever.</p></div>`}</main></div>`;
        B.hydrate(box); aplicarAjustes();
        if (!a) { if (caneta.on) ligarCaneta(false); return; }
        if (a.arquivo && !partesArquivo) { carregarPartes(a); return; }
        depoisDeDesenhar(box.querySelector('.cad-leitura'));
    }
    async function depoisDeDesenhar(raiz) {
        ligarEditor(raiz.querySelector('[data-editor]'));
        await imagensNuvem(raiz); await formulas(raiz);
        migrarAnotacoes(raiz); minhasViraNota(raiz);
        if (state.revisao) { fecharBalao(); return prepararRevisao(raiz); }
        pintar(raiz);
        ligarTinta(raiz);
    }
    async function carregarPartes(a) {
        const caminho = a.arquivo.arquivo;
        try { partesArquivo = { caminho, ...C.lerArquivo(await lerArquivo(caminho)) }; }
        catch (erro) { partesArquivo = { caminho, secoes: [] }; state.msg = erro.message; }
        render();
    }
    /* Cópia dos cadernos antes da mudança para o Caderno novo; "Desfazer" fica 7 dias. */
    function migrarUmaVez() {
        const antes = structuredClone(dados());
        const migrou = C.migrar(appData), limpou = C.limparMigracao(appData) | C.limparLixeira(appData) | C.limparModelo(appData);
        if (migrou || limpou) guardar(antes);
    }
    function avisoLixeira() {
        if (!C.podeRecuperar(appData)) return '';
        const l = dados().lixeira, ate = new Date(l.em + C.DIAS_DESFAZER * 864e5).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
        return `<div class="cad-migra cad-lixeira" role="status">${B.ph('trash')}<p>Você apagou ${l.total === 1 ? '1 caderno' : `${l.total} cadernos`}. Dá para recuperar tudo até ${ate}.</p><button type="button" class="qs-link" data-cad="recuperar-tudo">Recuperar cadernos</button></div>`;
    }
    function avisoMigracao() {
        if (!C.podeDesfazer(appData)) return '';
        const ate = new Date(dados().migracao.em + C.DIAS_DESFAZER * 864e5).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
        return `<div class="cad-migra" role="status">${B.ph('arrows-clockwise')}<p>Seus cadernos passaram para o Caderno novo, com uma cópia guardada. Se algo ficou estranho, dá para voltar até ${ate}.</p><button type="button" class="qs-link" data-cad="desfazer-migracao">Desfazer</button></div>`;
    }
    function abrir(chave) {
        if (timerSalvar) salvarAgora();
        const a = C.porChave(appData, chave, opcoes());
        if (box.contains(document.activeElement)) document.activeElement.blur?.();
        state.sel = chave; state.painel = 'leitura'; state.revisao = false; state.msg = ''; state.sessao = UI.uid('sessao'); partesArquivo = null;
        if (a) { C.abriu(appData, chave); guardar(); }
        try { sessionStorage.setItem('qg_caderno_sel', chave); } catch { /* só nesta visita */ }
        render();
        box.querySelector('.cad-leitura')?.scrollIntoView?.({ block: 'start' });
        // Página nova: o cursor já fica nas Anotações (ou no começo da folha).
        if (a && !a.nota) requestAnimationFrame(() => { const ed = editorAberto(), alvo = ed?.querySelector('.b-notas .cad-bloco-corpo') || ed; if (!alvo || ehToque()) return; ed.focus({ preventScroll: true }); const r = document.createRange(); r.selectNodeContents(alvo); r.collapse(true); getSelection().removeAllRanges(); getSelection().addRange(r); });
    }
    function garantirNota(a) {
        if (a.nota) return a.nota;
        const nota = C.criar(appData, { subjectId: a.subject.id, topicId: a.topic.id, itemId: a.item?.id || '', titulo: tituloDe(a) }, { makeId: UI.uid });
        // A versão "criado" (vazia) faz parte desta sessão de escrita: o primeiro salvamento entra nela.
        const v = C.versoes(appData, nota.id)[0];
        if (v && state.sessao) Object.assign(v, { sessao: state.sessao, inicio: Date.now() });
        a.nota = nota;
        return nota;
    }
    /* Título, fonte, situação e relacionados (antes ficavam no modo Editar). */
    function detalhes(a) {
        const nota = a.nota || { titulo: tituloDe(a), fonte: '', status: 'rascunho', relacionados: [], id: '' }, outros = dados().notas.filter(n => n.id !== nota.id);
        const node = UI.modal('cadDetalhes', 'Título, fonte e situação', `<form class="cad-novo" data-detalhes><label>Título<input class="qg-input" name="titulo" maxlength="120" value="${esc(nota.titulo === 'Caderno' ? tituloDe(a) : nota.titulo)}"></label>
            <label>Fonte (aula, livro, página)<input class="qg-input" name="fonte" maxlength="200" value="${esc(nota.fonte)}" placeholder="Ex.: Aula 3 do professor X, livro Y p. 42"></label>
            <label>Situação<select class="qg-input" name="status">${UI.options(Object.entries(C.STATUS), nota.status)}</select></label>
            ${outros.length ? `<label>Cadernos relacionados<select class="qg-input" name="relacionados" multiple size="${Math.min(5, outros.length)}">${outros.map(n => `<option value="${esc(n.id)}"${(nota.relacionados || []).includes(n.id) ? ' selected' : ''}>${esc(n.titulo)}</option>`).join('')}</select></label>` : ''}</form>`, '<button type="button" class="qg-btn light" data-close>Cancelar</button><button type="button" class="qg-btn" data-ok>Salvar</button>');
        node.querySelector('[data-ok]').addEventListener('click', () => {
            const f = new FormData(node.querySelector('[data-detalhes]')), antes = structuredClone(dados());
            if (timerSalvar) salvarAgora();
            const n = garantirNota(a);
            C.salvar(appData, n.id, { titulo: f.get('titulo') || tituloDe(a), fonte: f.get('fonte'), status: f.get('status'), relacionados: f.getAll('relacionados'), ...(a.nota === n && !n.texto && editorAberto() ? { texto: C.paraMarkdown(editorAberto()) } : {}) });
            if (!guardar(antes)) return;
            node.close(); render();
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
    const NOTAS_REVISAO = [['esqueci', 'Esqueci'], ['esforco', 'Lembrei com esforço'], ['facil', 'Lembrei fácil']];
    const botoesNota = () => NOTAS_REVISAO.map(([id, nome]) => `<button type="button" class="qg-btn rv-grade ${id}" data-nota="${id}">${nome}</button>`).join('');
    /* Mesmo caminho da Sessão do dia: a Memória sobe e a próxima revisão é marcada (Revisei e o fim do modo revisão). */
    function registrarRevisao(a, resposta) {
        const antes = structuredClone(dados());
        if (a.nota) C.revisei(appData, a.nota.id, hoje());
        const resultado = window.KingRevisoes?.rateTopic?.(a.subject.id, a.topic.id, resposta);
        if (resultado?.locked) { state.msg = `Este conteúdo já foi revisado e a nota ficou gravada. Próxima revisão: ${UI.br(resultado.date)}.`; state.revisao = false; render(); return true; }
        if (!resultado && !guardar(antes)) return false;
        state.msg = resultado?.date ? `Revisão registrada. Próxima: ${UI.br(resultado.date)}.` : resultado?.mastered ? 'Revisão registrada. Conteúdo dominado!' : 'Revisão registrada.';
        state.revisao = false;
        render();
        return true;
    }
    function revisei(a) {
        const node = UI.modal('cadRevisei', 'Como foi a revisão?', `<p class="qg-muted">Conta como revisão de ${esc(a.topic.nome)}: a Memória sobe e a próxima revisão é marcada como na Sessão do dia.</p><div class="qg-row cad-notas">${botoesNota()}</div>${!state.revisao && (a.nota || a.arquivo) ? `<p class="qg-muted cad-rev-sugere">Quer se testar antes? <button type="button" class="qs-link" data-rev-antes>Fazer o modo revisão</button></p>` : ''}`);
        node.addEventListener('click', e => {
            if (e.target.closest('[data-rev-antes]')) { node.close(); if (caneta.on) ligarCaneta(false); state.revisao = true; render(); return; }
            const resposta = e.target.closest('[data-nota]')?.dataset.nota;
            if (!resposta) return;
            if (registrarRevisao(a, resposta)) node.close();
        });
    }

    /* ---------- Etapa 5: IA pelo menu Mais e PDF/impressão ---------- */
    const criarCartoes = a => escolherRecorte(a, 'Criar cartões deste caderno', (partes, qtd) => gerarFlashcards(partes, qtd, a));
    async function iaDoMenu(acao) {
        box.querySelector('details.cad-mais')?.removeAttribute('open');
        if (state.revisao) { state.revisao = false; await render(); }
        if (!editorAberto() && !temCode(atual())) return showToast('Abra a folha do caderno para a IA escrever nela.', true);
        pedirIa(acao);
    }
    const NOMES_PAPEL = { liso: 'liso', pautado: 'pautado', quadriculado: 'quadriculado' };
    function imprimir(a) {
        if (state.revisao) return showToast('Saia do modo revisão para exportar.', true);
        box.querySelector('details.cad-mais')?.removeAttribute('open');
        if (timerSalvar) salvarAgora();
        const papel = papelAtual() === 'liso' ? 'pautado' : papelAtual();
        const node = UI.modal('cadPdf', 'PDF ou imprimir', `<form class="cad-novo cad-pdf" data-pdf>
            <label class="qg-row"><input type="checkbox" name="papel"${papelAtual() !== 'liso' ? ' checked' : ''}> Com o fundo de papel ${NOMES_PAPEL[papel]}</label>
            <label class="qg-row"><input type="checkbox" name="marcas" checked> Com as marcações coloridas</label>
            <label class="qg-row"><input type="checkbox" name="anot" checked> Com minhas notas</label>
            <p class="qg-muted">Na janela que abrir, escolha <b>Salvar como PDF</b> para ter o arquivo, ou a sua impressora. Se o fundo de papel ou as cores não aparecerem, marque <b>Gráficos de fundo</b> nas opções.</p></form>`,
            '<button type="button" class="qg-btn light" data-close>Cancelar</button><button type="button" class="qg-btn" data-ok>Abrir impressão</button>');
        node.querySelector('[data-ok]').addEventListener('click', () => {
            const f = node.querySelector('[data-pdf]').elements;
            const pronto = montarImpressao(a, { papel: f.papel.checked ? papel : 'liso', marcas: f.marcas.checked, anot: f.anot.checked });
            node.close();
            if (pronto) setTimeout(() => window.print(), 60);
        });
    }
    // Monta uma cópia limpa da página só para a impressão (some ao fechar a janela de impressão).
    function montarImpressao(a, { papel = 'liso', marcas = true, anot = true } = {}) {
        const vivo = box.querySelector('.cad-corpo');
        if (!vivo) return false;
        const corpo = vivo.cloneNode(true);
        if (marcas) for (const area of corpo.querySelectorAll('[data-alvo]')) {
            for (const f of C.faixas(appData, area.dataset.alvo, area.textContent).sort((p, q) => q.de - p.de)) {
                const r = faixa(area, f.de, f.ate);
                if (!r) continue;
                const m = document.createElement('mark'); m.className = `cad-imp-marca cor-${f.cor}`;
                try { m.append(r.extractContents()); r.insertNode(m); } catch { /* trecho que cruza blocos */ }
            }
        }
        if (anot) notasNaCopia(corpo, false);
        corpo.querySelectorAll('details.cad-anot').forEach(d => { const t = d.querySelector('textarea')?.value.trim(); if (anot && t) d.replaceWith(Object.assign(document.createElement('p'), { className: 'cad-imp-anot', textContent: `Minha anotação: ${t}` })); else d.remove(); });
        corpo.querySelectorAll('.cad-bloco-x, [data-skip], .cad-dica, .cad-citado, .cad-tinta, .cad-rev-mostrar, script, .cad-cornell-x').forEach(m => m.remove());
        corpo.querySelectorAll('[contenteditable], [data-editor], [data-ligado], [id]').forEach(m => { m.removeAttribute('contenteditable'); m.removeAttribute('data-editor'); m.removeAttribute('data-ligado'); m.removeAttribute('id'); });
        corpo.querySelectorAll('.cad-folha').forEach(f => { f.className = 'cad-folha papel-liso'; });
        document.getElementById('cad-impressao')?.remove();
        const folha = document.createElement('div');
        folha.id = 'cad-impressao';
        folha.className = `cad-imp papel-${C.papel(papel)}`;
        const info = [a.subject.subject, a.topic.nome, a.item?.nome].filter(Boolean).map(esc).join(' · ');
        folha.innerHTML = `<header class="cad-imp-cab"><small>${info}</small><h1>${esc(tituloDe(a))}</h1><p>King Master · Caderno de Revisão · ${new Date().toLocaleDateString('pt-BR')}${a.nota?.fonte ? ` · Fonte: ${esc(a.nota.fonte)}` : ''}</p></header><div class="cad-imp-corpo markdown-cad">${corpo.innerHTML}</div>`;
        document.body.append(folha);
        document.documentElement.classList.add('cad-imprimindo');
        const limpar = () => { folha.remove(); document.documentElement.classList.remove('cad-imprimindo'); };
        addEventListener('afterprint', limpar, { once: true });
        // Alguns celulares não avisam o fim da impressão: limpa quando a página volta a ter foco.
        setTimeout(() => addEventListener('focus', limpar, { once: true }), 1500);
        return true;
    }

    /* ---------- exportar ---------- */
    function baixar(nome, tipo, conteudo) {
        const url = URL.createObjectURL(new Blob([conteudo], { type: tipo })), link = Object.assign(document.createElement('a'), { href: url, download: nome });
        document.body.append(link); link.click(); link.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000);
    }
    function word(a) {
        if (state.revisao) return showToast('Saia do modo revisão para exportar.', true);
        const corpo = box.querySelector('.cad-corpo')?.cloneNode(true);
        if (!corpo) return;
        notasNaCopia(corpo, true);
        corpo.querySelectorAll('details.cad-anot').forEach(d => { const t = d.querySelector('textarea')?.value.trim(); d.replaceWith(Object.assign(document.createElement('p'), { innerHTML: t ? `<i>Minha anotação: ${esc(t)}</i>` : '' })); });
        corpo.querySelectorAll('.katex-mathml, .cad-bloco-x, .cad-cornell-x, [data-skip], .cad-dica, [data-ph], .cad-citado, .cad-tinta').forEach(m => m.remove());
        corpo.querySelectorAll('[contenteditable]').forEach(m => m.removeAttribute('contenteditable'));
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
        const lista = await window.kingGemini.generateMockQuestions({ subjects: materias.map(s => s.subject), topics: usadas.map(p => tituloDe(p.a)).slice(0, 12), count: qtd, level: 'enem', banca: 'ENEM', avoid: window.KingQuestoesBanco?.evitar?.(usadas.map(p => p.a.topic.id)) || [], source: fonte.texto, sourceLabel: rotulo || 'Meus cadernos' });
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
        const fonte = fonteOuErro(partes), F = window.KingFlashcards;
        if (!F?.suggest) throw new Error('Os flashcards não estão disponíveis agora.');
        const count = Math.min(10, Math.max(5, Number(qtd) || 8));
        F.suggest({
            deckId: `t:${a.topic.id}`, title: 'Criar cartões deste caderno', notebook: chaveDe(a), label: `Meu caderno: ${tituloDe(a)}`.slice(0, 100),
            generate: async ({ type = 'misto', avoid = [] } = {}) => {
                await window.kingGeminiReady;
                if (!window.kingGemini?.generateFlashcards) throw new Error('A IA não está disponível agora. Entre na sua conta e tente de novo.');
                return window.kingGemini.generateFlashcards({ subject: a.subject.subject, topic: a.topic.nome, source: fonte.texto, sourceLabel: `Meu caderno: ${tituloDe(a)}`.slice(0, 100), sourceType: 'text', count, level: 'enem', type, avoid });
            }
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
        if (cliqueCaneta(e)) return;
        const link = e.target.closest('a[data-link]');
        if (link) { e.preventDefault(); return C.porChave(appData, link.dataset.link, opcoes()) ? abrir(link.dataset.link) : showToast('Esse caderno não existe mais.', true); }
        if (cliqueRevisao(e)) return;
        const papel = e.target.closest('[data-papel]');
        if (papel) return abrirBalao(papel.dataset.papel);
        const tocado = destaqueNoPonto(e);
        if (tocado) return abrirBalao(tocado);
        const erro = e.target.closest('[data-erro]');
        if (erro) return window.KingErros?.open?.(Number(erro.dataset.erro) || erro.dataset.erro);
        if (e.target.closest('[data-caneta]')) return ligarCaneta(!caneta.on);
        const abrirBtn = e.target.closest('[data-abrir]');
        if (abrirBtn) return abrir(abrirBtn.dataset.abrir);
        const ir = e.target.closest('[data-ir]');
        if (ir) { e.preventDefault(); document.getElementById(ir.dataset.ir)?.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
        const rel = e.target.closest('[data-rel]');
        if (rel) { const n = dados().notas.find(x => x.id === rel.dataset.rel), a = n && assuntos().find(x => x.nota?.id === n.id); if (a) abrir(chaveDe(a)); return; }
        const aj = e.target.closest('[data-largura], [data-letra], [data-cornell-x], [data-cad-expandir]');
        if (aj) { e.preventDefault(); return mudarAjuste(aj); }
        const pp = e.target.closest('[data-papel]');
        if (pp) { const antes = structuredClone(dados()); dados().papel = C.papel(pp.dataset.papel); if (guardar(antes)) { box.querySelectorAll('[data-papel]').forEach(b => b.setAttribute('aria-pressed', String(b === pp))); box.querySelector('.cad-folha')?.setAttribute('class', `cad-folha papel-${papelAtual()}`); } return; }
        const acao = e.target.closest('[data-cad]')?.dataset.cad, a = atual();
        if (!acao) return;
        const acoes = {
            backup, semana: () => revisaoPeriodo('semana'), mes: () => revisaoPeriodo('mes'),
            voltar() { state.painel = 'lista'; render(); },
            'apagar-tudo'() {
                const n = dados().notas.length;
                if (!n || !confirm(`Apagar todos os seus cadernos (${n === 1 ? '1 caderno' : `${n} cadernos`})?

Saem os textos, as versões, os destaques, as anotações e os traços de caneta. Fica uma cópia por ${C.DIAS_DESFAZER} dias para você recuperar.`)) return;
                document.activeElement?.blur?.();
                salvarAgora(); clearTimeout(timerSalvar);
                if (caneta.on) ligarCaneta(false);
                const antes = structuredClone(dados());
                if (!C.apagarTudo(appData) || !guardar(antes)) return;
                try { Object.keys(localStorage).filter(k => k.startsWith('qg_caderno_rascunho:')).forEach(k => localStorage.removeItem(k)); } catch { /* nada */ }
                state.revisao = false; state.msg = ''; state.painel = 'lista';
                soltarEditor(); render();
                window.mostrarDesfazer?.(n === 1 ? '1 caderno apagado.' : `${n} cadernos apagados.`, () => acoes['recuperar-tudo']());
            },
            'recuperar-tudo'() {
                // A folha aberta (vazia) não pode salvar por cima do caderno que volta.
                soltarEditor();
                const antes = structuredClone(dados());
                if (C.recuperarTudo(appData) && guardar(antes)) { state.msg = 'Pronto: seus cadernos voltaram.'; render(); }
            },
            'desfazer-migracao'() {
                if (!confirm('Voltar os cadernos para como estavam antes da mudança? O texto de agora fica guardado em Versões.')) return;
                const antes = structuredClone(dados());
                if (C.desfazerMigracao(appData) && guardar(antes)) { state.msg = 'Pronto: voltou como estava. O texto de agora ficou guardado em Versões.'; render(); }
            },
            editar() { const ed = editorAberto(); if (ed) { ed.focus(); ed.scrollIntoView({ block: 'center', behavior: 'smooth' }); } },
            detalhes: () => a && detalhes(a),
            foco() { state.foco = !state.foco; document.documentElement.classList.toggle('cad-foco', state.foco); render(); },
            'rascunho-usar'() { const r = a && lerRascunho(rascunhoDe(a)), ed = editorAberto(); if (!r || !ed) return; ed.innerHTML = htmlSeguro(r.html); B.hydrate(ed); try { localStorage.removeItem(chaveRascunho(rascunhoDe(a))); } catch { /* nada */ } salvarAgora(); state.msg = 'Rascunho recuperado e salvo. O texto de antes ficou em Versões.'; render(); },
            'rascunho-fora'() { if (a) try { localStorage.removeItem(chaveRascunho(rascunhoDe(a))); } catch { /* nada */ } render(); },
            revisar() { if (!a) return; if (box.contains(document.activeElement)) document.activeElement.blur?.(); if (timerSalvar) salvarAgora(); if (caneta.on) ligarCaneta(false); state.revisao = !state.revisao; state.msg = ''; render(); box.querySelector('.cad-leitura')?.scrollIntoView?.({ block: 'start' }); },
            treinar: () => a && window.KingTreino?.openTopic?.(a.subject.id, a.topic.id, 'train'),
            'erros-todos'() { if (!a) return; window.showSection?.('caderno-erros'); window.KingErros?.filter?.({ topicId: a.topic.id }); },
            painel() { state.painelAberto = !state.painelAberto; },
            datas() { if (!a) return; box.querySelector('details.cad-mais')?.removeAttribute('open'); window.KingRevisoes?.openTopicDates(a.subject.id, a.topic.id); },
            revisei: () => a && revisei(a), versoes: () => a?.nota && versoes(a), word: () => a && word(a),
            questoes: () => a && escolherRecorte(a, 'Gerar questões do meu caderno', (partes, qtd) => gerarQuestoes(partes, qtd, `Questões: ${tituloDe(a)}`)),
            flash: () => a && criarCartoes(a),
            'ia-exemplo': () => iaDoMenu('exemplo'), 'ia-resumir': () => iaDoMenu('resumir'), 'ia-perguntas': () => iaDoMenu('perguntas'),
            pdf: () => a && imprimir(a),
            marcacoes: () => a && painelMarcacoes(a),
            'cartoes-prontos'() { if (a?.arquivo && window.KingFlashcards?.addReady?.(a.arquivo.assunto)) render(); },
            'ver-cartoes': () => a && window.KingFlashcards?.manage?.({ deckId: `t:${a.topic.id}` }),
            apagar() {
                if (!a?.nota || !confirm('Apagar suas notas, versões e destaques deste caderno? O arquivo do caderno (se houver) continua.')) return;
                const copia = C.apagar(appData, a.nota.id); saveAppData(); render();
                mostrarDesfazer('Notas apagadas.', () => { const b = dados(); b.notas.push(copia.nota); b.versoes.push(...copia.versoes); b.destaques.push(...copia.destaques); if (copia.tinta?.length) (b.tinta ||= []).push(...copia.tinta); saveAppData(); render(); });
            }
        };
        acoes[acao]?.();
    });
    box.addEventListener('input', e => {
        if (e.target.matches('[data-cad-busca]')) { state.busca = e.target.value; state.resultados = null; trocarLista(); clearTimeout(e.target._t); e.target._t = setTimeout(fazerBusca, 220); }
        if (e.target.closest?.('[data-editor]')) agendarPapeis();
        if (e.target.matches('[data-anot]')) { clearTimeout(e.target._t); e.target._t = setTimeout(() => { C.anotar(appData, e.target.dataset.anot, e.target.value); guardar(); }, 600); }
    });
    box.addEventListener('change', e => { if (e.target.matches('[data-cad-imagem]')) { const a = atual(); if (a) inserirImagem(e.target.files?.[0], a); e.target.value = ''; } });
    box.addEventListener('toggle', e => { const g = e.target.dataset?.grupo; if (g) e.target.open ? state.abertos.add(g) : state.abertos.delete(g); }, true);
    // Sair da página ou trocar de aba: salva o que estiver pendente.
    window.addEventListener('beforeunload', () => { if (timerSalvar) salvarAgora(); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && timerSalvar) salvarAgora(); });
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && state.foco && !document.querySelector('.king-modal, .cad-menu')) { state.foco = false; document.documentElement.classList.remove('cad-foco'); render(); } });

    /* ---------- abrir a partir da revisão (por cima da Sessão do dia) ---------- */
    /* Linhas da árvore de um conteúdo; com itemId, o assunto escolhido vem primeiro. */
    function doConteudo(subjectId, topicId) {
        const m = arvore().find(x => String(x.subject.id) === String(subjectId)), c = m?.conteudos.find(x => String(x.topic.id) === String(topicId));
        return c?.linhas || [];
    }
    /* Textos dos cadernos de um conteúdo (o que você escreveu e os arquivos do site), para a revisão. */
    async function textosDoConteudo(subjectId, topicId) {
        await carregarIndice();
        const saida = [];
        for (const a of doConteudo(subjectId, topicId)) {
            if (a.arquivo) try { saida.push({ titulo: tituloDe(a), texto: C.lerArquivo(await lerArquivo(a.arquivo.arquivo)).corpo }); } catch { /* sem o arquivo agora */ }
            if (a.nota?.texto) saida.push({ titulo: tituloDe(a), texto: a.nota.texto });
        }
        return saida;
    }
    async function abrirSobre(subjectId, topicId, itemId = '') {
        await carregarIndice();
        const todas = doConteudo(subjectId, topicId), pedido = itemId ? todas.find(a => String(a.item?.id || '') === String(itemId)) : null;
        const lista = todas.filter(a => a.nota || a.arquivo || a === pedido);
        if (!todas.length) return showToast('Não achei este conteúdo no checklist.', true);
        // Sem caderno ainda: abre a página do assunto na aba do Caderno, pronta para escrever.
        if (!lista.length || (pedido && !pedido.nota && !pedido.arquivo)) {
            const a = pedido || todas[0];
            if (!confirm(`${nomeLinha(a)} ainda não tem caderno. Abrir a página para escrever agora?`)) return;
            document.querySelectorAll('.cad-camada').forEach(x => x.remove());
            window.KingEstudo?.minimize?.();
            return abrirConteudo(subjectId, topicId, a.item?.id || '');
        }
        if (pedido) lista.splice(lista.indexOf(pedido), 1), lista.unshift(pedido);
        const camada = document.createElement('div');
        camada.className = 'qs-screen cad-camada'; camada.setAttribute('role', 'dialog'); camada.setAttribute('aria-modal', 'true'); camada.setAttribute('aria-label', 'Caderno');
        document.body.append(camada);
        let escolhido = pedido || lista.sort((x, y) => (y.nota?.atualizadoEm || 0) - (x.nota?.atualizadoEm || 0))[0];
        C.abriu(appData, chaveDe(escolhido)); guardar();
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
            const ir = ev.target.closest('[data-ir]');
            if (ir) { ev.preventDefault(); camada.querySelector(`#${CSS.escape(ir.dataset.ir)}`)?.scrollIntoView({ behavior: 'smooth' }); }
        });
        camada.addEventListener('change', ev => { if (ev.target.matches('.cad-troca')) { escolhido = lista.find(a => chaveDe(a) === ev.target.value) || escolhido; desenhar(); } });
        desenhar();
    }
    /* Abre a aba já no caderno do conteúdo. */
    async function abrirConteudo(subjectId, topicId, itemId = '') {
        await carregarIndice();
        const todas = doConteudo(subjectId, topicId);
        // O assunto pedido; senão o caderno mais recente do conteúdo; senão a visão geral do conteúdo.
        const a = (itemId && todas.find(x => String(x.item?.id || '') === String(itemId))) || todas.filter(x => x.nota || x.arquivo).sort((x, y) => (y.nota?.atualizadoEm || 0) - (x.nota?.atualizadoEm || 0))[0] || todas[0];
        if (a) {
            // Antes de trocar de página: salva a de agora e tira o cursor dela (senão a tela antiga ficaria no lugar da nova).
            if (timerSalvar) salvarAgora();
            if (box.contains(document.activeElement)) document.activeElement.blur?.();
            state.revisao = false;
            state.sel = chaveDe(a); state.painel = 'leitura'; state.sessao = UI.uid('sessao'); state.msg = ''; state.busca = ''; partesArquivo = null;
            state.abertos.add(`m${a.subject.id}`); state.abertos.add(`c${a.topic.id}`);
            C.abriu(appData, state.sel); guardar();
            try { sessionStorage.setItem('qg_caderno_sel', state.sel); } catch { /* só nesta visita */ }
        }
        showSection('caderno-revisao');
        render();
    }

    window.addEventListener('king-master-section', e => { if (e.detail === 'caderno-revisao') { carregarIndice(true).then(() => render()); } });
    window.addEventListener('king-master-data-changed', () => { if (!salvandoAqui && !timerSalvar && document.getElementById('caderno-revisao')?.classList.contains('active') && !box.contains(document.activeElement)) render(); });
    try { state.sel = sessionStorage.getItem('qg_caderno_sel') || ''; } catch { /* nada */ }
    carregarIndice().then(() => { window.KingRevisoes?.renderMap?.(); window.KingMaterias?.render?.(); render(); });
    window.KingCadernos = { render, temCaderno, textosDoConteudo, abrirSobre, abrirConteudo, carregarIndice };
})();
