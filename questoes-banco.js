/* Banco de questões da aba Questões.
   Fontes (o índice com os metadados fica em dados/questoes/<disciplina>.json; o texto vem na hora, das fontes abertas):
   - ENEM 2009–2023 (api.enem.dev), com gabarito oficial;
   - ENEM 2024 e 2025 e as 2ª aplicações/PPL (Matemática e Natureza), tirados dos PDFs do INEP e guardados no próprio site (dados/questoes-enem);
   - vestibulares e concursos militares de História e Geografia (acervo CEIA-POSITIVO/vestibular-gen_qa, Hugging Face);
   - FUVEST e UNICAMP 2018–2025 de todas as matérias (acervo BLUEX, Hugging Face);
   - questões de listas de estudo (com a resolução escrita), guardadas no próprio site (dados/questoes-listas);
   - questões criadas pela IA no estilo de cada prova, guardadas na conta.
   Aqui ficam só os dados; a tela é questoes.js. */
(() => {
    'use strict';
    const A = window.KingQuestoesAssuntos;
    const DISC = A.DISCIPLINAS;
    const ENEM_API = 'https://api.enem.dev/v1';
    const HF = 'https://datasets-server.huggingface.co/rows';
    const VERSAO_INDICE = '20261217-1';
    const FONTES = ['enem', 'vest', 'bluex', 'enemp', 'lista'];
    const AREAS = { linguagens: 'Linguagens', humanas: 'Humanas', natureza: 'Natureza', matematica: 'Matemática' };
    const MILITARES = new Set(['EsPCEx', 'ESA', 'EFOMM', 'AFA', 'EEAR', 'EN', 'Escola Naval', 'IME', 'ITA', 'CN', 'Colégio Naval', 'EPCAR', 'EsSA', 'ESPCEX']);
    const LETRAS = 'ABCDE';
    const MAX_GERADAS = 80;

    const esc = t => String(t ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const urlImagem = u => (/^https:\/\/enem\.dev\/[^\s"'<>)]+$/.test(String(u || '')) && !/broken-image/.test(u)) || /^dados\/questoes-enem\/img\/[\w-]+\/\d+-\d+\.webp$/.test(String(u || '')) ? String(u) : '';
    const dados = () => (typeof appData !== 'undefined' ? appData : {});
    const Check = () => window.KingChecklistCore;
    const toast = (m, e) => window.showToast?.(m, e);
    const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };

    // ----- Texto das questões -----
    // Markdown simples das questões do ENEM: negrito, itálico, imagens e parágrafos (sempre escapado).
    function markdown(texto) {
        return String(texto || '').split(/\n{2,}/).map(bloco => {
            let p = esc(bloco.trim());
            if (!p) return '';
            p = p.replace(/!\[[^\]]*\]\(([^)\s]+)\)/g, (_, u) => { const url = urlImagem(u.replace(/&amp;/g, '&')); return url ? `<img src="${esc(url)}" alt="Imagem da questão" loading="lazy">` : ''; });
            p = p.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[\s(])\*([^*\n]+)\*/g, '$1<em>$2</em>');
            p = p.replace(/ {2,}\n/g, ' ').replace(/\n/g, ' ');
            return p.startsWith('<img') && !/<img[^>]*>.+/.test(p) ? p : `<p>${p}</p>`;
        }).join('');
    }
    // Texto simples (vestibulares e IA): junta linhas quebradas no meio da frase e separa os parágrafos.
    function textoPlano(texto) {
        const linhas = String(texto || '').replace(/\r/g, '').split('\n').map(l => l.replace(/\s+/g, ' ').trim());
        const paragrafos = [];
        let atual = '';
        for (const l of linhas) {
            if (!l) { if (atual) paragrafos.push(atual); atual = ''; continue; }
            const novoItem = /^(\d{1,2}\)|[IVX]{1,4}[.)–-]\s|[a-e]\)\s|[-•]\s|\[\d+\])/.test(l);
            if (atual && (novoItem || /[.:;?!»”"]$/.test(atual))) { paragrafos.push(atual); atual = l; }
            else atual = atual ? `${atual} ${l}` : l;
        }
        if (atual) paragrafos.push(atual);
        return paragrafos.map(p => `<p>${esc(p).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')}</p>`).join('');
    }
    // Texto da IA em parágrafos e listas, sempre escapado.
    function textoIa(texto) {
        const linhas = String(texto || '').split(/\n+/).map(l => l.trim()).filter(Boolean);
        let html = '', lista = false;
        for (const l of linhas) {
            const item = /^[-•*]\s+/.test(l);
            if (item && !lista) { html += '<ul>'; lista = true; }
            if (!item && lista) { html += '</ul>'; lista = false; }
            const t = esc(l.replace(/^[-•*]\s+/, '')).replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
            html += item ? `<li>${t}</li>` : `<p>${t}</p>`;
        }
        return html + (lista ? '</ul>' : '');
    }

    // ----- Conversão de cada fonte para o formato do cartão -----
    function normalizarEnem(q) {
        const alternativas = (Array.isArray(q?.alternatives) ? q.alternatives : []).map(a => ({ letra: String(a.letter || ''), texto: String(a.text || ''), imagem: urlImagem(a.file) }));
        const correta = LETRAS.indexOf(String(q?.correctAlternative || '').toUpperCase());
        if (alternativas.length !== 5 || correta < 0) return null;
        const contexto = String(q.context || '');
        const arquivos = (Array.isArray(q.files) ? q.files : []).map(urlImagem).filter(u => u && !contexto.includes(u));
        return { formato: 'markdown', rotulo: `ENEM ${q.year} · questão ${q.index}`, contexto, introducao: String(q.alternativesIntroduction || ''), alternativas, correta, imagens: arquivos,
            temImagem: /!\[/.test(contexto) || arquivos.length > 0 || alternativas.some(a => a.imagem) };
    }
    // Questão tirada do PDF do INEP (dados/questoes-enem/<prova>.json).
    function normalizarProvaPdf(prova, q) {
        const alternativas = (Array.isArray(q?.alternativas) ? q.alternativas : []).map(a => ({ letra: String(a.letra || ''), texto: String(a.texto || ''), imagem: urlImagem(a.imagem) }));
        if (alternativas.length !== 5 || !(q.correta >= 0 && q.correta < 5) || q.anulada) return null;
        const aplicacao = { regular: '', 'Belém': 'aplicação de Belém' }[prova?.aplicacao] ?? String(prova?.aplicacao || '');
        const contexto = String(q.contexto || '');
        return { formato: 'markdown', rotulo: `ENEM ${prova.ano}${aplicacao ? ` ${aplicacao}` : ''} · questão ${q.n}`, contexto, introducao: '', alternativas, correta: q.correta, imagens: [],
            temImagem: /!\[/.test(contexto) || alternativas.some(a => a.imagem) };
    }
    // Questão de lista de estudo (dados/questoes-listas/<lista>.json): texto, alternativas e resolução escrita.
    function normalizarLista(lista, q) {
        const alternativas = (Array.isArray(q?.alternativas) ? q.alternativas : []).map((t, i) => ({ letra: LETRAS[i], texto: String(t), imagem: '' }));
        if (alternativas.length < 4 || alternativas.length > 5 || !(q.correta >= 0 && q.correta < alternativas.length)) return null;
        return { formato: 'texto', rotulo: `${q.prova} ${q.ano} · questão ${q.n}`, contexto: String(q.contexto || ''), introducao: '', alternativas, correta: q.correta, imagens: [], temImagem: false,
            explicacao: String(q.resolucao || ''), lista: String(lista?.nome || ''), origem: String(lista?.origem || '') };
    }
    function normalizarVestibular(o) {
        const alt = o?.alternatives || {};
        let letras = LETRAS.split('').filter(k => String(alt[k] || '').trim());
        // O acervo completa as questões de 4 alternativas com um "E) Nenhuma das anteriores" artificial.
        if (letras.length === 5 && alt.E === 'Nenhuma das anteriores' && o.answer !== 'E') letras = letras.slice(0, 4);
        const correta = letras.indexOf(String(o?.answer || '').toUpperCase());
        if (letras.length < 4 || correta < 0) return null;
        return { formato: 'texto', rotulo: String(o.titulo || '').replace(/\s*-\s*Quest[aã]o\s*$/i, '').replace(/\s{2,}/g, ' ').trim(), contexto: String(o.question || ''), introducao: '',
            alternativas: letras.map((k, i) => ({ letra: LETRAS[i], texto: String(alt[k]), imagem: '' })), correta, imagens: [], temImagem: false };
    }
    function normalizarBluex(r) {
        const alternativas = (Array.isArray(r?.alternatives) ? r.alternatives : []).map((t, i) => ({ letra: LETRAS[i], texto: String(t).replace(/^\s*[a-eA-E]\)\s*/, ''), imagem: '' }));
        const correta = LETRAS.indexOf(String(r?.answer || '').toUpperCase());
        if (alternativas.length < 4 || correta < 0) return null;
        const imagens = (Array.isArray(r.associated_images) ? r.associated_images : []).filter(b => /^[A-Za-z0-9+/=\s]+$/.test(String(b).slice(0, 200)) && String(b).length < 3e6).map(b => { const dados64 = String(b).replace(/\s+/g, ''); return `data:image/${dados64.startsWith('/9j/') ? 'jpeg' : 'png'};base64,${dados64}`; });
        const [inst, ano] = String(r.id || '').split('_');
        return { formato: 'texto', rotulo: `${inst === 'USP' ? 'FUVEST' : inst} ${ano}`, contexto: String(r.question || ''), introducao: '', alternativas, correta, imagens, temImagem: imagens.length > 0 };
    }

    // ----- Índice -----
    const indices = new Map(); // disc -> entradas
    let resumo = null;
    async function carregarResumo() {
        if (resumo) return resumo;
        try { resumo = (await (await fetch(`dados/questoes/resumo.json?v=${VERSAO_INDICE}`)).json()).total || {}; } catch { return Object.fromEntries(Object.keys(DISC).map(d => [d, 0])); }
        return resumo;
    }
    async function carregarIndice(disc) {
        if (indices.has(disc)) return indices.get(disc);
        const resposta = await fetch(`dados/questoes/${disc}.json?v=${VERSAO_INDICE}`);
        if (!resposta.ok) throw new Error('Não foi possível carregar o índice de questões. Verifique a internet e tente de novo.');
        const { provas, q } = await resposta.json();
        const lista = q.map(([fonte, ref, sub, dif, p, ano, img]) => ({
            id: `${FONTES[fonte]}-${ref}`, fonte: FONTES[fonte], ref, disc, sub: sub || '', dif, prova: provas[p], ano, img: !!img,
        }));
        indices.set(disc, lista);
        return lista;
    }
    const origemDe = e => e.fonte === 'ia' ? 'ia' : e.fonte === 'imp' ? 'imp' : e.fonte === 'lista' ? 'lista' : /^ENEM\b/.test(e.prova) ? 'enem' : MILITARES.has(e.prova) ? 'militar' : 'vest';
    const temaDe = e => String(e.sub || '').split('.')[0];

    // Questões criadas pela IA viram entradas do mesmo jeito que as do índice.
    function entradasIa(discs) {
        const importadas = banco().importadas.filter(q => discs.includes(q.disc)).map(q => ({ id: q.id, fonte: 'imp', disc: q.disc, sub: q.sub || '', dif: q.dif, prova: q.prova, ano: q.ano, img: false, em: q.em, materiaId: q.materiaId, topicId: q.topicId, itemId: q.itemId, assuntoNome: q.assuntoNome }));
        return banco().geradas.filter(q => (q.discs || [q.disc]).some(d => discs.includes(d))).map(q => ({
            materiaId: q.materiaId, topicId: q.topicId, itemId: q.itemId, assuntoNome: q.assuntoNome,
            id: q.id, fonte: 'ia', disc: (q.discs || [q.disc]).find(d => discs.includes(d)), sub: q.sub || '', dif: { basico: 1, medio: 2, dificil: 3 }[q.nivel] || 0, prova: `IA · estilo ${q.banca}`, ano: new Date(q.em || Date.now()).getFullYear(), img: !!q.imagem, em: q.em,
        })).concat(importadas);
    }

    // Aplica os filtros às entradas. b = { respondidas, salvas }.
    function filtrar(entradas, f, b = {}) {
        const respondidas = b.respondidas || {}, salvas = b.salvas || {};
        const ids = new Set(f.ids || []);
        const temas = new Set(f.temas || []), subs = new Set(f.subs || []);
        const origens = new Set(f.origens || []);
        // Prova, ano, dificuldade e situação aceitam um valor ou uma lista: dentro do filtro as escolhas somam (OU).
        const comoLista = v => (Array.isArray(v) ? v : v === undefined || v === null || v === '' ? [] : [v]).map(String).filter(Boolean);
        const provas = comoLista(f.prova), anos = comoLista(f.ano), difs = comoLista(f.dif), situacoes = comoLista(f.situacao);
        const situacaoBate = (tipo, r, id) => tipo === 'nao' ? !r : tipo === 'acertei' ? Boolean(r?.ok) : tipo === 'errei' ? Boolean(r && !r.ok) : tipo === 'salvas' ? Boolean(salvas[id]) : true;
        const discsComAssunto = new Set([...temas, ...subs].map(x => x.split('.')[0]));
        const lista = entradas.filter(e => {
            if (ids.size) return ids.has(e.id);
            if (f.discs?.length && !f.discs.includes(e.disc)) return false;
            if (discsComAssunto.has(e.disc)) {
                const tema = `${e.disc}.${temaDe(e)}`;
                if (!temas.has(tema) && !subs.has(`${e.disc}.${e.sub}`)) return false;
            }
            if (origens.size && !origens.has(origemDe(e))) return false;
            if (provas.length && !provas.some(p => p.startsWith('@') ? origemDe(e) === p.slice(1) : e.prova === p)) return false;
            if (anos.length && !anos.includes(String(e.ano))) return false;
            if (f.anoDe && e.ano < Number(f.anoDe)) return false;
            if (f.anoAte && e.ano > Number(f.anoAte)) return false;
            if (difs.length && !difs.includes(String(e.dif))) return false;
            if (f.imagem === 'com' && !e.img) return false;
            if (f.imagem === 'sem' && e.img) return false;
            if (situacoes.length && !situacoes.some(tipo => situacaoBate(tipo, respondidas[e.id], e.id))) return false;
            return true;
        });
        // Embaralhado por padrão, com as inéditas antes das já feitas.
        if (f.ordem === 'aleatoria') return lista.sort((a, c) => Number(!!respondidas[a.id]) - Number(!!respondidas[c.id]) || hash(a.id + f.semente) - hash(c.id + f.semente));
        // Sem ano conhecido vai para o fim, nas duas ordens.
        const recentes = f.ordem === 'recentes';
        const anoDe = e => e.ano || (recentes ? -1 : 9999);
        // Padrão: ENEM primeiro, a partir de 2009; depois as outras provas, das mais antigas para as mais novas.
        const enemPrimeiro = f.ordem === 'enem' ? (e => (origemDe(e) === 'enem' && (e.fonte === 'enem' || e.fonte === 'enemp') ? 0 : 1)) : () => 0;
        return lista.sort((a, c) => enemPrimeiro(a) - enemPrimeiro(c) || (recentes ? anoDe(c) - anoDe(a) : anoDe(a) - anoDe(c)) || ordemFonte(a) - ordemFonte(c) || String(a.ref ?? a.id).localeCompare(String(c.ref ?? c.id), 'pt', { numeric: true }));
    }
    const ordemFonte = e => ({ enem: 0, enemp: 0, bluex: 1, vest: 2, lista: 2, ia: 3 })[e.fonte] ?? 4;

    // Contagem por tema e subtema dentro das entradas (para mostrar nos filtros).
    function contarAssuntos(entradas) {
        const c = {};
        for (const e of entradas) {
            const tema = `${e.disc}.${temaDe(e)}`;
            c[tema] = (c[tema] || 0) + 1;
            if (e.sub && !e.sub.endsWith('.')) c[`${e.disc}.${e.sub}`] = (c[`${e.disc}.${e.sub}`] || 0) + 1;
        }
        return c;
    }

    function desempenho(respondidas) {
        const porDisc = {}, porSub = {};
        for (const r of Object.values(respondidas || {})) {
            const disc = DISC[r.d] ? r.d : 'outras';
            const linha = porDisc[disc] ||= { total: 0, acertos: 0, erradas: 0 };
            linha.total++; if (r.ok) linha.acertos++; else linha.erradas++;
            if (DISC[disc] && r.s && A.nomeSub(disc, r.s)) {
                const chave = `${disc}.${r.s}`;
                const ls = porSub[chave] ||= { total: 0, acertos: 0 };
                ls.total++; if (r.ok) ls.acertos++;
            }
        }
        const fracos = Object.entries(porSub).filter(([, v]) => v.total >= 3).map(([k, v]) => ({ chave: k, ...v, pct: Math.round(v.acertos / v.total * 100) })).sort((a, b) => a.pct - b.pct || b.total - a.total).slice(0, 6);
        return { porDisc, porSub, fracos };
    }

    // ----- Matérias do aluno -> disciplinas do banco -----
    const chaveMateria = m => window.KingSubjectIcons?.chave?.(m?.subject, m?.area) || '';
    function discDaMateria(m) {
        if (!m) return [];
        const nome = A.norm(m.subject);
        if (/ingles/.test(nome)) return ['ingles'];
        if (/espanhol/.test(nome)) return ['espanhol'];
        if (/^linguagens/.test(nome)) return A.discDaArea('linguagens');
        const k = chaveMateria(m);
        if (k === 'redacao') return [];
        if (k === 'matematica') return ['matematica', 'geometria', 'estatistica'];
        if (k === 'idiomas') return ['ingles', 'espanhol'];
        if (k === 'interpretacao') return ['portugues', 'literatura'];
        if (k === 'atualidades') return ['geografia', 'sociologia', 'historia'];
        if (/filo\/socio/.test(nome)) return ['filosofia', 'sociologia'];
        if (DISC[k]) return [k];
        return AREAS[m.area] ? A.discDaArea(m.area) : [];
    }

    // ----- Estado -----
    const banco = () => {
        const d = dados();
        if (!d.bancoQuestoes || typeof d.bancoQuestoes !== 'object') d.bancoQuestoes = {};
        const b = d.bancoQuestoes;
        if (!b.respondidas || typeof b.respondidas !== 'object') b.respondidas = {};
        if (!b.salvas || typeof b.salvas !== 'object') b.salvas = {};
        if (!Array.isArray(b.geradas)) b.geradas = [];
        if (!Array.isArray(b.importadas)) b.importadas = [];
        if (!b.reportadas || typeof b.reportadas !== 'object' || Array.isArray(b.reportadas)) b.reportadas = {};
        return b;
    };
    const conteudos = new Map(); // id -> questão pronta
    // Cópia neste aparelho: questão já aberta abre de novo mesmo sem internet ou com a fonte fora do ar.
    const LIMITE_COPIAS = 3000, LIMITE_ESPERA = 12000;
    let copias = null;
    const pedido = req => new Promise((ok, falha) => { req.onsuccess = () => ok(req.result); req.onerror = () => falha(req.error); });
    function abrirCopias() {
        return copias ||= new Promise((ok, falha) => {
            const req = indexedDB.open('king-questoes', 1);
            req.onupgradeneeded = () => req.result.createObjectStore('q', { keyPath: 'id' }).createIndex('em', 'em');
            req.onsuccess = () => ok(req.result);
            req.onerror = () => falha(req.error);
        }).catch(erro => { copias = null; throw erro; });
    }
    async function lerCopia(id) {
        try { return (await pedido((await abrirCopias()).transaction('q').objectStore('q').get(id)))?.q || null; } catch { return null; }
    }
    async function guardarCopia(id, q) {
        try {
            const loja = (await abrirCopias()).transaction('q', 'readwrite').objectStore('q');
            await pedido(loja.put({ id, q, em: Date.now() }));
            let sobra = await pedido(loja.count()) - LIMITE_COPIAS;
            if (sobra > 0) loja.index('em').openCursor().onsuccess = evento => { const c = evento.target.result; if (c && sobra-- > 0) { c.delete(); c.continue(); } };
        } catch { /* sem espaço ou sem IndexedDB: segue só com a internet */ }
    }

    const espera = () => AbortSignal.timeout ? { signal: AbortSignal.timeout(LIMITE_ESPERA) } : {};
    // ----- Texto de cada questão, baixado só quando o cartão aparece -----
    const provasPdf = new Map(); // id da prova -> arquivo, baixado uma vez só
    function provaPdf(id) {
        if (!provasPdf.has(id)) provasPdf.set(id, fetch(`dados/questoes-enem/${id}.json?v=${VERSAO_INDICE}`, espera()).then(r => { if (!r.ok) throw new Error('falhou'); return r.json(); }).catch(erro => { provasPdf.delete(id); throw erro; }));
        return provasPdf.get(id);
    }
    const listas = new Map(); // id da lista -> arquivo, baixado uma vez só
    function lista(id) {
        if (!/^[\w-]+$/.test(id)) return Promise.reject(new Error('falhou'));
        if (!listas.has(id)) listas.set(id, fetch(`dados/questoes-listas/${id}.json?v=${VERSAO_INDICE}`, espera()).then(r => { if (!r.ok) throw new Error('falhou'); return r.json(); }).catch(erro => { listas.delete(id); throw erro; }));
        return listas.get(id);
    }
    async function buscarConteudo(e) {
        if (e.fonte === 'ia') {
            const q = banco().geradas.find(x => x.id === e.id);
            return q ? { formato: 'ia', rotulo: `Criada pela IA · estilo ${q.banca}`, contexto: q.contexto, introducao: '', alternativas: q.alternativas, correta: q.correta, explicacao: q.explicacao, imagens: [], foto: q.imagem || null } : null;
        }
        if (e.fonte === 'imp') {
            const q = banco().importadas.find(x => x.id === e.id);
            return q ? { formato: 'texto', rotulo: `${q.prova} ${q.ano}${q.numero ? ` · questão ${q.numero}` : ''}`, contexto: q.contexto, introducao: '', alternativas: q.alternativas, correta: q.correta, imagens: [] } : null;
        }
        if (e.fonte === 'enem') {
            const [ano, n, lingua] = String(e.ref).split('-');
            const r = await fetch(`${ENEM_API}/exams/${ano}/questions/${n}${lingua ? `?language=${lingua}` : ''}`, espera());
            if (r.status === 429) throw new Error('pausa');
            if (!r.ok) throw new Error('falhou');
            return normalizarEnem(await r.json());
        }
        if (e.fonte === 'lista') {
            const [id, n] = String(e.ref).split(':');
            const arquivo = await lista(id);
            return normalizarLista(arquivo, (arquivo.questoes || []).find(q => String(q.n) === n));
        }
        if (e.fonte === 'enemp') {
            const [id, n] = String(e.ref).split(':');
            const prova = await provaPdf(id);
            return normalizarProvaPdf(prova, (prova.questoes || []).find(q => String(q.n) === n));
        }
        const ds = e.fonte === 'vest' ? 'dataset=CEIA-POSITIVO/vestibular-gen_qa&config=default&split=train' : 'dataset=portuguese-benchmark-datasets/BLUEX&config=default&split=questions';
        const r = await fetch(`${HF}?${ds}&offset=${e.ref}&length=1`, espera());
        if (r.status === 429) throw new Error('pausa');
        if (!r.ok) throw new Error('falhou');
        const row = (await r.json())?.rows?.[0]?.row;
        return e.fonte === 'vest' ? normalizarVestibular(row?.original_question) : normalizarBluex(row);
    }
    // ----- Usados pelas telas -----
    async function todas(discs) { const validas = discs.filter(d => DISC[d]); await Promise.all(validas.map(carregarIndice)); return [...validas.flatMap(d => indices.get(d) || []), ...entradasIa(validas)]; }
    // Questão reportada some do banco, dos treinos, dos simulados e das listas até ser liberada.
    const visivel = e => !banco().reportadas[e.id];
    async function entradas(discs) { return (await todas(discs)).filter(visivel); }
    async function conteudo(e) {
        const pronto = conteudos.get(e.id);
        if (pronto && !pronto.erro) return pronto;
        const daInternet = !['ia', 'imp', 'lista'].includes(e.fonte), copia = daInternet ? await lerCopia(e.id) : null;
        if (copia) { conteudos.set(e.id, copia); return copia; }
        for (let vez = 0; ; vez++) {
            try { const q = await buscarConteudo(e); if (q) { conteudos.set(e.id, q); if (daInternet && !q.erro) guardarCopia(e.id, q); } return q; }
            catch (erro) { if (erro?.message !== 'pausa' || vez >= 2) throw erro; await new Promise(ok => setTimeout(ok, 1500 * (vez + 1))); }
        }
    }
    async function porIds(ids, { reportadas = false } = {}) {
        const faltam = new Set(ids), achadas = new Map();
        for (const e of [...[...indices.values()].flat(), ...entradasIa(Object.keys(DISC))]) if (faltam.has(e.id)) achadas.set(e.id, e);
        if (achadas.size < faltam.size) for (const e of await todas(Object.keys(await carregarResumo()))) if (faltam.has(e.id)) achadas.set(e.id, e);
        return ids.map(id => achadas.get(id)).filter(e => e && (reportadas || visivel(e)));
    }
    // Resolução passo a passo. Errou: guarda uma por alternativa marcada, que começa pelo passo onde ela falha.
    // Acertou ou ainda não respondeu: a mesma resolução geral, pedida uma vez só.
    const chaveResolucao = (id, escolha, correta) => Number.isInteger(escolha) && escolha !== correta && LETRAS[escolha] ? `${id}:${LETRAS[escolha]}` : id;
    async function resolver(e, escolha, silencioso) {
        const q = await conteudo(e);
        if (!q) return '';
        const chave = chaveResolucao(e.id, escolha, q.correta);
        const pronta = lerResolucoes()[chave];
        if (pronta) return pronta;
        if (silencioso && (!navigator.onLine || !window.kingGemini?.explainQuestion)) return '';
        return pedirResolucao(e, q, chave === e.id ? null : escolha, chave);
    }
    /* Enunciados que o aluno já tem nestes conteúdos (criados pela IA ou importados), mais novos primeiro. */
    function evitar(topicIds = [], limite = 25) {
        const ids = new Set(topicIds.map(String));
        return [...banco().geradas, ...banco().importadas].filter(q => ids.has(String(q.topicId))).slice(0, limite).map(q => String(q.contexto || '').replace(/\s+/g, ' ').trim().slice(0, 180)).filter(Boolean);
    }
    function guardarGeradas(lista, { subject, topic, item }) {
        const discs = discDaMateria(subject), chave = Check().banks(topic)[0];
        // Questão quase igual a uma que já existe neste conteúdo não entra de novo.
        const parecida = window.KingMockExamCore?.parecida, ja = [...banco().geradas, ...banco().importadas].filter(q => String(q.topicId) === String(topic.id)).map(q => String(q.contexto || ''));
        lista = parecida ? lista.filter(q => !parecida(String(q.stem || ''), ja)) : lista;
        const novas = lista.map((q, i) => {
            const disc = chave ? chave.split('.')[0] : discs[0] || 'portugues';
            return { id: `ia-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}${i}`, fonte: 'ia', banca: 'ENEM', nivel: 'medio', discs: [disc], disc, sub: chave ? chave.split('.').slice(1).join('.') : '', materiaId: subject.id, materiaNome: subject.subject, topicId: topic.id, ...(item ? { itemId: item.id } : {}),
                assuntoNome: String((item || topic).nome).slice(0, 100), contexto: String(q.stem || ''), busca: '', alternativas: q.choices.map((texto, k) => ({ letra: LETRAS[k], texto: String(texto), imagem: '' })), correta: q.correctIndex, explicacao: String(q.explanation || ''), em: Date.now() };
        });
        const b = banco();
        b.geradas = [...novas, ...b.geradas].slice(0, MAX_GERADAS);
        window.saveAppData?.();
        return novas;
    }
    function guardarImportadas(lista, { name, year }) {
        const b = banco(), antes = b.importadas;
        const novas = lista.map((q, i) => {
            const materia = (dados().cycleItems || []).find(m => String(m.id) === String(q.subjectId)), topico = materia?.topicos?.find(t => String(t.id) === String(q.topicId));
            const chave = Check().banks(topico)[0] || '', disc = chave.split('.')[0] || discDaMateria(materia)[0] || 'portugues';
            const item = Check().items(topico).find(x => A.norm(x.nome) === A.norm(q.item));
            return { id: `imp-${Date.now().toString(36)}-${i}`, disc, sub: chave.split('.').slice(1).join('.'), dif: q.dif, prova: String(name).slice(0, 40), ano: year, numero: q.number, materiaId: materia?.id || '', topicId: topico?.id || '', ...(item ? { itemId: item.id } : {}), assuntoNome: topico?.nome || '', contexto: q.stem, alternativas: q.choices.map((texto, k) => ({ letra: LETRAS[k], texto, imagem: '' })), correta: q.correct, em: Date.now() };
        });
        if (antes.length + novas.length > 300) { toast('O limite é de 300 questões importadas. Apague provas antigas antes.', true); return 0; }
        b.importadas = [...novas, ...antes];
        try { window.saveAppData?.(); } catch { b.importadas = antes; toast('Não foi possível salvar as questões.', true); return 0; }
        return novas.length;
    }

    // ----- Registro das respostas -----
    function materiaDaEntrada(e) {
        const materias = dados().cycleItems || [];
        if (e.fonte === 'ia' || e.fonte === 'imp') { const q = [...banco().geradas, ...banco().importadas].find(x => x.id === e.id); const m = materias.find(x => String(x.id) === String(q?.materiaId)); if (m) return m; }
        const ligada = materias.find(m => (m.topicos || []).some(t => Check().banks(t).includes(`${e.disc}.${e.sub}`)));
        if (ligada) return ligada;
        const candidatas = materias.filter(m => discDaMateria(m).includes(e.disc));
        return candidatas.sort((a, b) => discDaMateria(a).length - discDaMateria(b).length)[0] || null;
    }
    const topicoDaEntrada = (e, materia) => (materia?.topicos || []).find(t => e.topicId ? String(t.id) === String(e.topicId) : Check().banks(t).includes(`${e.disc}.${e.sub}`));
    function registrar(e, escolha, correta, { segundos = 0, itemId = e.itemId } = {}) {
        const ok = escolha === correta;
        const b = banco();
        const antes = b.respondidas[e.id];
        b.respondidas[e.id] = { ok, em: Date.now(), d: e.disc, s: e.sub || '', n: (Number(antes?.n) || (antes ? 1 : 0)) + 1, ...(segundos ? { t: segundos } : {}) };
        const d = dados();
        const materia = materiaDaEntrada(e);
        const campo = ok ? 'acertos' : 'erros';
        if (materia) {
            materia.questoes = (Number(materia.questoes) || 0) + 1;
            materia[campo] = (Number(materia[campo]) || 0) + 1;
        }
        // O resultado alimenta o conteúdo do checklist ligado a este subtema.
        const topico = topicoDaEntrada(e, materia);
        if (topico) {
            topico.questoes = (Number(topico.questoes) || 0) + 1;
            topico[campo] = (Number(topico[campo]) || 0) + 1;
            topico.desempenhoRecentes = [...(topico.desempenhoRecentes || []), { questoes: 1, acertos: ok ? 1 : 0, em: Date.now() }].slice(-40);
        }
        // Um registro por dia, matéria e conteúdo no histórico, somando as questões do banco.
        if (typeof criarItemHistoricoRegistro === 'function' && Array.isArray(d.historyItems)) {
            const nome = materia ? materia.subject : (DISC[e.disc]?.nome || 'Questões');
            const novo = criarItemHistoricoRegistro({ segundos: 0, materia: nome, assunto: topico?.nome || 'Banco de questões', cor: materia?.color || '#2563eb', tipo: 'Estudo', comentario: '', atividade: 'estudo' });
            let item = d.historyItems.find(h => h.origem === 'banco-questoes' && h.dataISO === novo.dataISO && h.materia === nome && h.assunto === novo.assunto && (h.itemId || '') === (itemId || ''));
            if (!item) { item = Object.assign(novo, { questoes: 0, acertos: 0, erros: 0, subjectId: materia?.id || '', tipoEstudo: 'questoes', ...(topico ? { topicId: topico.id } : {}), ...(itemId ? { itemId } : {}), origem: 'banco-questoes' }); d.historyItems.push(item); }
            item.questoes = (Number(item.questoes) || 0) + 1;
            item[campo] = (Number(item[campo]) || 0) + 1;
            // Com o cronômetro ligado o tempo já está sendo contado por ele.
            if (segundos && !(typeof isRunning !== 'undefined' && isRunning && currentMode === 'estudo')) item.tempoSegundos = (Number(item.tempoSegundos) || 0) + Math.min(600, segundos);
            item.comentario = `${item.acertos} de ${item.questoes} acertos no banco de questões.`;
        }
        window.saveAppData?.();
        if (typeof renderizarCiclo === 'function') try { renderizarCiclo(); } catch { /* a tela de matérias se atualiza depois */ }
    }
    // ----- Problemas reportados pelo aluno -----
    const MOTIVOS = { enunciado: 'Enunciado incompleto', gabarito: 'Gabarito errado', materia: 'Matéria errada', imagem: 'Imagem faltando' };
    function reportar(e, motivo, nota = '') {
        if (!MOTIVOS[motivo]) return false;
        banco().reportadas[e.id] = { motivo, em: Date.now(), d: e.disc || '', s: e.sub || '', fonte: e.fonte || '', ...(String(nota).trim() ? { nota: String(nota).trim().slice(0, 300) } : {}) };
        window.saveAppData?.();
        return true;
    }
    function liberar(id) { const b = banco(), antes = b.reportadas[id]; delete b.reportadas[id]; window.saveAppData?.(); return antes; }
    function alternarSalva(id) {
        const b = banco();
        if (b.salvas[id]) delete b.salvas[id]; else b.salvas[id] = Date.now();
        window.saveAppData?.();
    }

    // Resoluções ficam só neste aparelho (não pesam na nuvem).
    const CHAVE_IA = 'qg_qb_resolucoes';
    const lerResolucoes = () => { try { return JSON.parse(localStorage.getItem(CHAVE_IA) || '{}') || {}; } catch { return {}; } };
    function guardarResolucao(id, texto) {
        try {
            const todas = lerResolucoes();
            todas[id] = texto;
            const chaves = Object.keys(todas);
            chaves.slice(0, Math.max(0, chaves.length - 300)).forEach(k => delete todas[k]);
            localStorage.setItem(CHAVE_IA, JSON.stringify(todas));
        } catch { /* sem espaço: o texto fica só na tela */ }
    }
    async function pedirResolucao(e, q, escolha, chave) {
        await window.kingGeminiReady;
        if (!window.kingGemini?.explainQuestion) throw new Error('A resolução com IA não está disponível agora. Entre na sua conta e tente de novo.');
        const texto = await window.kingGemini.explainQuestion({
            question: `${String(q.contexto).replace(/!\[[^\]]*\]\([^)]*\)/g, '[imagem]')}\n\n${q.introducao || ''}`,
            alternatives: q.alternativas.map(a => a.imagem ? '[alternativa em imagem]' : a.texto).concat(Array(5).fill('—')).slice(0, 5),
            correct: LETRAS[q.correta], chosen: Number.isInteger(escolha) ? LETRAS[escolha] : '', hasImage: !!q.temImagem, exam: q.rotulo,
        });
        guardarResolucao(chave, texto);
        return texto;
    }

    // ----- Questões criadas pela IA -----
    async function fotoIlustrativa(busca) {
        if (!busca) return null;
        try {
            const r = await fetch(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(busca)}&page_size=10&mature=false`);
            if (!r.ok) return null;
            const f = ((await r.json())?.results || []).find(x => /^https:\/\/[^\s"'<>]+$/.test(String(x?.url || '')) && Number(x.width) >= 480 && !/\.(svg|gif)(\?|$)/i.test(x.url));
            return f ? { src: f.url, autor: String(f.creator || '').slice(0, 60), licenca: String(f.license || '').toUpperCase().slice(0, 12), pagina: /^https:\/\//.test(String(f.foreign_landing_url || '')) ? f.foreign_landing_url : '' } : null;
        } catch { return null; }
    }
    /* Questões novas de um conteúdo ou assunto. Opcional: no estilo de uma questão errada. */
    async function gerar({ subject, topic, item, count = 5, focus = [] }) {
        await window.kingGeminiReady;
        if (!window.kingGemini?.generateMockQuestions) throw new Error('A IA não está disponível agora. Entre na sua conta e tente de novo.');
        const avoid = evitar([topic.id]);
        const lista = await window.kingGemini.generateMockQuestions({ subjects: [subject.subject], topics: [item ? `${topic.nome}: ${item.nome}` : topic.nome], count, level: 'enem', banca: 'ENEM', banco: true, avoid, ...(focus.length ? { focus } : {}) });
        if (!lista.length) throw new Error('A IA não trouxe questões válidas. Tente de novo.');
        return guardarGeradas(lista, { subject, topic, item });
    }
    function excluirGerada(id) {
        const b = banco();
        b.geradas = b.geradas.filter(q => q.id !== id); b.importadas = b.importadas.filter(q => q.id !== id);
        conteudos.delete(id);
        window.saveAppData?.();
    }
    function corpoDaQuestao(q) {
        const foto = q.foto?.src ? `<figure class="qb-figure"><img src="${esc(q.foto.src)}" alt="Imagem ilustrativa" loading="lazy" referrerpolicy="no-referrer"><figcaption>Imagem ilustrativa${q.foto.autor ? ` · ${q.foto.pagina ? `<a href="${esc(q.foto.pagina)}" target="_blank" rel="noopener">${esc(q.foto.autor)}</a>` : esc(q.foto.autor)}` : ''}${q.foto.licenca ? ` · ${esc(q.foto.licenca)}` : ''}</figcaption></figure>` : '';
        let corpo = q.formato === 'markdown' ? markdown(q.contexto) : q.formato === 'ia' ? textoIa(q.contexto) : textoPlano(q.contexto);
        // Nas provas da FUVEST e da UNICAMP a figura entra onde o texto marca "[IMAGE n]".
        const usadas = new Set();
        const figura = src => `<img src="${esc(src)}" alt="Figura da questão" loading="lazy">`;
        corpo = corpo.replace(/(?:<p>)?\[IMAGE (\d+)\](?:<\/p>)?/g, (_, i) => { const src = q.imagens?.[Number(i)]; if (!src) return ''; usadas.add(Number(i)); return figura(src); });
        const imagens = (q.imagens || []).filter((_, i) => !usadas.has(i)).map(figura).join('');
        return foto + corpo + imagens;
    }
    window.KingQuestoesBanco = Object.freeze({ markdown, textoPlano, textoIa, normalizarEnem, normalizarProvaPdf, normalizarLista, normalizarVestibular, normalizarBluex, chaveResolucao, filtrar, contarAssuntos, discDaMateria, desempenho, origemDe, resumo: carregarResumo, entradas, porIds, conteudo, registrar, resolver, corpo: corpoDaQuestao, banco, salvar: alternarSalva, MOTIVOS, reportar, liberar, materiaDaEntrada, topicoDaEntrada, gerar, evitar, guardarGeradas, guardarImportadas, excluir: excluirGerada });
})();
