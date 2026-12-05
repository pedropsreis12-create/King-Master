/* Flashcards: tela principal, revisão em tela cheia, criação rápida, sugestões da IA e migração.
   A lógica (FSRS, baralhos, fila) fica em flashcards-core.js. */
(() => {
    const core = window.KingFlashcardsCore, UI = window.KingUI, B = window.KingBase, Check = window.KingChecklistCore;
    const root = document.getElementById('flashRoot');
    if (!core || !UI || !B || !root) return;
    const { esc } = UI;
    const box = () => core.ensure(appData);
    const migrated = () => box().version >= 2;
    const M = () => window.KingMaterias;
    const subjectById = id => appData.cycleItems.find(item => String(item.id) === String(id)) || null;
    const topicOf = deck => deck?.topicId ? (subjectById(deck.subjectId)?.topicos || []).find(topic => String(topic.id) === deck.topicId) || null : null;
    const colorOf = subject => subject && M()?.color ? M().color(subject) : 'data-subject-color="outra" style="--c:var(--accent-color)"';
    const iconOf = (deck, size) => { const subject = subjectById(deck.subjectId), topic = topicOf(deck); return subject ? (topic && M()?.topicIcon ? M().topicIcon(subject, topic, size) : B.icon(subject.subject, size)) : `<span class="fc-free-icon">${B.ph('cards')}</span>`; };
    const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches || ['reduced', 'off'].includes(document.documentElement.dataset.a11yMotion);
    const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    const bytes = value => new TextEncoder().encode(JSON.stringify(value)).length;
    const day = time => new Date(time).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
    const findCard = id => box().cards.find(card => card.id === id);
    const deckOfCard = card => core.deckOf(appData, card);
    const DECK_LABEL = deck => deck.free ? 'Baralho livre' : `${deck.subjectName} › ${deck.name}`;

    function persist(message) {
        try {
            // Tudo ainda vai num documento só da nuvem (limite de 1 MiB).
            if (bytes(appData) > 850000) throw new Error('Seus dados estão perto do limite de sincronização. Apague cartões antigos antes de criar mais.');
            saveAppData();
            if (message) showToast(message);
            return true;
        } catch (error) { showToast(error.message || 'Não foi possível salvar. Tente de novo.', true); return false; }
    }
    function refreshOthers() {
        try { window.renderizarRevisoes?.(); window.KingMaterias?.render?.(); window.KingHoje?.render?.(); window.atualizarIndicadoresNavegacao?.(); } catch { /* segue */ }
    }

    /* ---------- migração (uma vez, com cópia antes e Desfazer por 7 dias) ---------- */
    let migrating = false;
    async function migrateNow() {
        if (migrating || migrated() || box().migrationUndone) return false;
        migrating = true;
        try {
            // As matérias precisam estar arrumadas antes: os baralhos são os conteúdos do checklist.
            if (window.KingLimpezaConteudos?.precisa?.(appData)) await window.KingLimpeza?.rodar?.();
            if (migrated()) return false;
            const hasCards = box().cards.length > 0;
            let marco = '';
            if (hasCards) {
                marco = await window.KingAutoBackup?.marco?.('antes-dos-flashcards-novos') || '';
                if (!marco) { console.warn('Migração dos flashcards adiada: a cópia de segurança não pôde ser feita.'); return false; }
            }
            if (migrated()) return false;
            const result = core.migrate(appData, Date.now());
            if (!result) return false;
            if (hasCards) {
                const copy = { at: Date.now(), marco, data: result.backup };
                appData.flashcardsBackup = bytes(copy) < 200000 ? copy : { at: copy.at, marco };
            }
            if (!persist()) { appData.flashcards = result.backup; delete appData.flashcardsBackup; return false; }
            render(); refreshOthers();
            if (hasCards) showToast(`${plural(result.report.cards, 'cartão passou', 'cartões passaram')} para os Flashcards novos. Dá para desfazer por 7 dias.`);
            return true;
        } catch (error) { console.error('Migração dos flashcards falhou; nada foi salvo.', error); return false; }
        finally { migrating = false; }
    }
    const undoUntil = () => { const saved = appData.flashcardsBackup; return saved?.at && Date.now() - saved.at < core.UNDO_DAYS * core.DAY ? saved.at + core.UNDO_DAYS * core.DAY : 0; };
    async function undoMigration() {
        const saved = appData.flashcardsBackup;
        if (!undoUntil()) return showToast('O prazo de 7 dias para desfazer já passou.', true);
        let data = saved.data;
        if (!data && saved.marco) data = (await window.KingAutoBackup?.list?.() || []).find(item => item.id === saved.marco)?.data?.flashcards;
        if (!data) return showToast('Não achei a cópia de antes neste aparelho. Veja Ajustes › Cópias automáticas.', true);
        if (!confirm('Voltar os flashcards para como estavam antes da troca? As revisões feitas depois disso serão desfeitas.')) return;
        const before = structuredClone(appData.flashcards);
        appData.flashcards = { ...structuredClone(data), migrationUndone: Date.now() };
        if (!persist('Migração desfeita. Seus cartões voltaram como estavam.')) { appData.flashcards = before; return; }
        render(); refreshOthers();
    }
    function redo() {
        delete box().migrationUndone;
        migrateNow();
    }

    /* ---------- erro do Caderno → cartão ---------- */
    function syncErrors() {
        if (!migrated() || appData.autopilot?.autoErrorFlashcards === false) return 0;
        const made = core.syncErrors(appData, {
            errors: appData.cadernoErrosItems || [], since: Number(box().migratedAt) || Date.now(), makeId: UI.uid,
            topicIdOf: item => { const subject = window.KingErros?.subjectOf?.(item); return subject ? window.KingErros?.topicOf?.(item, subject)?.id || '' : ''; }
        });
        if (made.length && persist()) { showToast(made.length === 1 ? 'O erro virou um flashcard (veio do erro).' : `${made.length} erros viraram flashcards.`); if (isOpen()) render(); }
        return made.length;
    }

    /* ---------- destaque do Caderno → cartão de lacuna ---------- */
    const plainCache = new Map();
    function plainOf(md) {
        if (plainCache.has(md)) return plainCache.get(md);
        const div = document.createElement('div');
        div.innerHTML = window.KingCadernosCore.render(md).html;
        const out = div.textContent || '';
        if (plainCache.size > 60) plainCache.clear();
        plainCache.set(md, out);
        return out;
    }
    /* Texto atual do alvo (nota do aluno) ou null para o arquivo do caderno (usa a frase guardada no destaque). */
    function highlightText(alvo) {
        const m = /^nota:(.+)$/.exec(String(alvo));
        if (!m) return null;
        const nota = window.KingCadernosCore.nota(appData, m[1]);
        return nota ? plainOf(nota.texto || '') : '';
    }
    function highlightTopic(alvo) {
        const C = window.KingCadernosCore, s = String(alvo), m = /^nota:(.+)$/.exec(s);
        if (m) return String(C.nota(appData, m[1])?.topicId || '');
        const a = /^arq:([^#]+)#/.exec(s)?.[1];
        if (!a) return '';
        for (const subject of appData.cycleItems || []) for (const topic of subject.topicos || []) {
            if (String(topic.id) === a || String(topic.base || '') === a || (Check?.items ? Check.items(topic) : topic.itens || []).some(item => String(item.id) === a)) return String(topic.id);
        }
        return '';
    }
    function syncHighlights({ quiet = false } = {}) {
        const C = window.KingCadernosCore;
        if (!migrated() || !C || box().migrationUndone) return 0;
        const before = JSON.stringify(box().cards.length) + (box().fromHighlights || []).length;
        const out = core.syncHighlights(appData, { highlights: C.ensure(appData).destaques, textOf: highlightText, topicOf: highlightTopic, makeId: UI.uid });
        const changed = out.made.length || out.updated || out.archived || out.restored || before !== JSON.stringify(box().cards.length) + (box().fromHighlights || []).length;
        if (changed && persist()) {
            if (!quiet && out.made.length) showToast(out.made.length === 1 ? 'O destaque virou um flashcard de lacuna.' : `${out.made.length} destaques viraram flashcards.`);
            if (!quiet && out.archived) showToast(out.archived === 1 ? 'Destaque apagado: o cartão dele foi arquivado.' : `${out.archived} cartões arquivados (destaques apagados).`);
            if (isOpen()) render();
            updateDashboard();
        }
        return out.made.length;
    }
    const fromNotebook = ({ alvos = [], notebook = '' } = {}) => migrated() ? core.fromNotebook(appData, { alvos, notebook }) : 0;

    /* ---------- tela principal ---------- */
    const isOpen = () => document.getElementById('flashcards')?.classList.contains('active');
    const expanded = new Set();
    function weekHtml(week) {
        const max = Math.max(1, ...week), names = ['hoje', ...Array.from({ length: 6 }, (_, i) => new Date(Date.now() + (i + 1) * core.DAY).toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', ''))];
        return `<div class="fc-week" role="img" aria-label="Próximos 7 dias: ${week.map((n, i) => `${names[i]} ${n}`).join(', ')}">${week.map((n, i) => `<span title="${names[i]}: ${plural(n, 'cartão', 'cartões')}"><i style="transform:scaleY(${n ? Math.max(0.12, n / max) : 0})"></i></span>`).join('')}</div>`;
    }
    function tileHtml(deck, stats) {
        const empty = !stats.total;
        return `<article class="fc-deck${empty ? ' empty' : ''}" data-deck="${esc(deck.id)}" ${colorOf(subjectById(deck.subjectId))}>
            <div class="fc-deck-top">${iconOf(deck, 40)}${empty ? '' : `<span class="fc-due${stats.due ? '' : ' zero'}"><b class="qg-n">${stats.due}</b><small>${stats.due === 1 ? 'vencido' : 'vencidos'}</small></span>`}</div>
            <h3>${esc(deck.name)}</h3>
            <p class="fc-meta">${empty ? 'Nenhum cartão ainda' : `${plural(stats.total, 'cartão', 'cartões')} · ${plural(stats.new, 'novo', 'novos')}${stats.stubborn ? ` · <span class="fc-bad">${plural(stats.stubborn, 'teimoso', 'teimosos')}</span>` : ''}`}</p>
            ${empty ? '' : weekHtml(stats.week)}
            <div class="fc-deck-actions">${empty ? `<button type="button" class="qs-link" data-fc="add">${B.ph('plus')} Cartão</button><button type="button" class="qs-link" data-fc="ai">${B.ph('sparkle')} IA</button>` : `<button type="button" class="qg-btn light" data-fc="study-deck"${stats.due + stats.new ? '' : ' disabled'}>${B.ph('play')} Estudar</button><button type="button" class="qs-link" data-fc="manage">Gerenciar</button>`}</div>
        </article>`;
    }
    let syncing = false;
    function render() {
        if (migrated() && !syncing) { syncing = true; try { syncHighlights({ quiet: true }); } finally { syncing = false; } }
        if (!migrated()) {
            root.innerHTML = box().migrationUndone
                ? `<div class="fc-blank">${B.ph('cards')}<h2>Você desfez a troca</h2><p>Seus cartões estão guardados como eram antes. Quando quiser, volte para os Flashcards novos.</p><button type="button" class="qg-btn" data-fc="redo">Usar os Flashcards novos</button></div>`
                : `<div class="fc-blank">${B.ph('cards')}<p>Preparando seus cartões…</p></div>`;
            B.hydrate(root);
            if (!box().migrationUndone) migrateNow();
            return;
        }
        const now = Date.now(), q = core.queue(appData, { now }), all = core.decks(appData), stats = core.statsByDeck(appData, now), blank = { total: 0, due: 0, new: 0, stubborn: 0, week: Array(7).fill(0) };
        const of = deck => stats.get(deck.id) || blank, totalCards = [...stats.values()].reduce((n, row) => n + row.total, 0);
        const stubborn = [...stats.values()].reduce((n, row) => n + row.stubborn, 0), nextAt = Math.min(...[...stats.values()].map(row => row.next || Infinity));
        const until = undoUntil();
        const hero = q.items.length
            ? `<button type="button" class="fc-go" data-fc="study">${B.ph('play')}<span><b>${q.cleanup ? 'Sessão de limpeza' : 'Estudar agora'}</b><small>${plural(q.items.length, 'cartão', 'cartões')} · ~${q.minutes} min${q.cleanup ? ` · ${q.due} vencidos, ${core.CLEANUP} por vez` : ''}</small></span></button>`
            : `<div class="fc-go done">${B.ph('check-circle')}<span><b>${totalCards ? 'Tudo em dia' : 'Comece seus cartões'}</b><small>${totalCards ? (Number.isFinite(nextAt) ? `Próximo cartão: ${day(nextAt)}` : 'Nenhum cartão marcado') : 'Crie um cartão ou peça sugestões da IA depois de estudar.'}</small></span></div>`;
        const pills = [
            stubborn ? `<button type="button" class="qg-pill bad" data-fc="stubborn">${B.ph('warning')} ${plural(stubborn, 'cartão teimoso', 'cartões teimosos')}</button>` : '',
            q.newWaiting > q.fresh ? `<span class="qg-pill">${plural(q.newWaiting - q.fresh, 'novo espera', 'novos esperam')} (até ${core.config(appData).newPerDay} por dia)</span>` : ''
        ].join('');
        const groups = appData.cycleItems.map(subject => {
            const decks = all.filter(deck => deck.subjectId === String(subject.id)), used = decks.filter(deck => of(deck).total), open = expanded.has(String(subject.id));
            const shown = open ? decks : used, due = used.reduce((n, deck) => n + of(deck).due, 0), count = used.reduce((n, deck) => n + of(deck).total, 0);
            return `<section class="fc-subject" ${colorOf(subject)}><header>${B.icon(subject.subject, 34)}<h2>${esc(subject.subject)}</h2><span class="qg-muted qg-sm">${count ? `${plural(count, 'cartão', 'cartões')}${due ? ` · ${due} ${due === 1 ? 'vencido' : 'vencidos'}` : ''}` : 'sem cartões'}</span><button type="button" class="qs-link" data-fc="expand" data-subject="${esc(subject.id)}" aria-expanded="${open}">${open ? 'Só os com cartões' : `Todos os conteúdos (${decks.length})`}</button></header>
                ${shown.length ? `<div class="fc-decks">${shown.map(deck => tileHtml(deck, of(deck))).join('')}</div>` : ''}</section>`;
        }).join('');
        const free = all.find(deck => deck.free), trash = box().trash;
        root.innerHTML = `<div class="fc-head"><div><span class="workspace-kicker">RECUPERAÇÃO ATIVA</span><h1>Flashcards</h1></div><div class="qg-row"><button type="button" class="qg-btn light" data-fc="settings" aria-label="Ajustes dos flashcards">${B.ph('sliders-horizontal')}</button><button type="button" class="qg-btn light" data-fc="ai-pick">${B.ph('sparkle')} Criar com IA</button><button type="button" class="qg-btn" data-fc="add">${B.ph('plus')} Cartão</button></div></div>
            ${until ? `<p class="fc-note">${B.ph('arrows-clockwise')}<span>Seus cartões passaram para os Flashcards novos. Se algo ficou estranho, dá para voltar até ${day(until)}.</span><button type="button" class="qs-link" data-fc="undo">Desfazer migração</button></p>` : ''}
            ${hero}${pills ? `<div class="qg-row fc-pills">${pills}</div>` : ''}
            <div class="fc-groups">${groups}
            <section class="fc-subject" data-subject-color="outra" style="--c:var(--accent-color)"><header><span class="fc-free-icon">${B.ph('cards')}</span><h2>Fora do checklist</h2></header><div class="fc-decks">${tileHtml(free, of(free))}</div></section></div>
            ${trash.length ? `<details class="fc-trash"><summary>Baralhos antigos na lixeira (${trash.length})</summary>${trash.map(entry => `<div><span>${esc(entry.deck?.name || 'Baralho')} · ${plural(box().cards.filter(card => card.deckId === entry.deck?.id).length, 'cartão', 'cartões')}</span><button type="button" class="qs-link" data-fc="restore" data-id="${esc(entry.deck?.id)}">Recuperar</button></div>`).join('')}</details>` : ''}`;
        B.hydrate(root);
        updateDashboard(q);
    }
    function updateDashboard(q = migrated() ? core.queue(appData) : null) {
        const n = q ? q.items.length : 0, badge = document.getElementById('navFlashcardsBadge');
        if (badge) { badge.textContent = String(n); badge.hidden = !n; }
    }
    function restoreTrash(deckId) {
        const index = box().trash.findIndex(entry => entry.deck?.id === deckId);
        if (index < 0) return;
        const [entry] = box().trash.splice(index, 1), hit = core.findTopic(appData, entry.deck), to = hit ? core.topicDeck(hit.topic.id) : core.FREE;
        for (const card of box().cards) if (card.deckId === deckId) { card.deckId = to; if (to === core.FREE) card.oldDeck = core.text(entry.deck.name, 80); }
        if (!persist(hit ? `Cartões recuperados em ${hit.topic.nome}.` : 'Cartões recuperados no Baralho livre.')) { box().trash.splice(index, 0, entry); return; }
        render();
    }

    /* ---------- ajustes ---------- */
    function settings() {
        const cfg = core.config(appData);
        const node = UI.modal('fcSettings', 'Ajustes dos flashcards', `<div class="fc-form">
            <label>Meta de lembrança: <b data-ret-label>${Math.round(cfg.retention * 100)}%</b><input type="range" min="80" max="95" step="1" value="${Math.round(cfg.retention * 100)}" data-ret><small class="qg-muted">Mais alta: revisões mais frequentes. 90% é o equilíbrio recomendado.</small></label>
            <label>Cartões novos por dia<input class="qg-input" type="number" min="0" max="200" value="${cfg.newPerDay}" data-new></label>
            <fieldset class="fc-colors"><legend>Destaques do Caderno que viram cartão</legend>${core.HIGHLIGHT_COLORS_ALL.map(cor => `<label class="fc-color"><input type="checkbox" data-cor="${cor}"${cfg.colors.includes(cor) ? ' checked' : ''}><i class="fc-swatch" style="background:${window.KingCadernosCore?.CORES?.[cor]?.[1] || '#ddd'}" aria-hidden="true"></i>${({ amarelo: 'Amarelo', verde: 'Verde', azul: 'Azul', rosa: 'Rosa' })[cor]}</label>`).join('')}<small class="qg-muted">Cada trecho destacado nessas cores vira um cartão de lacuna. Apagar o destaque arquiva o cartão.</small></fieldset></div>`, '<button type="button" class="qg-btn" data-save>Salvar</button>');
        node.querySelector('[data-ret]').addEventListener('input', event => { node.querySelector('[data-ret-label]').textContent = `${event.target.value}%`; });
        node.querySelector('[data-save]').addEventListener('click', () => {
            box().config = { retention: Number(node.querySelector('[data-ret]').value) / 100, newPerDay: Math.max(0, Math.min(200, Math.round(Number(node.querySelector('[data-new]').value) || 0))), colors: [...node.querySelectorAll('[data-cor]:checked')].map(input => input.dataset.cor) };
            if (persist('Ajuste salvo.')) { node.close(); syncHighlights(); render(); refreshOthers(); }
        });
    }

    /* ---------- painel lateral: criar e editar ---------- */
    let drawer = null;
    function deckOptions(selected) {
        const all = core.decks(appData);
        return appData.cycleItems.map(subject => `<optgroup label="${esc(subject.subject)}">${all.filter(deck => deck.subjectId === String(subject.id)).map(deck => `<option value="${esc(deck.id)}"${deck.id === selected ? ' selected' : ''}>${esc(deck.name)}</option>`).join('')}</optgroup>`).join('') + `<option value="${core.FREE}"${selected === core.FREE ? ' selected' : ''}>Baralho livre (fora do checklist)</option>`;
    }
    function openDrawer({ deckId = '', cardId = '', front = '', back = '', label = '' } = {}) {
        if (!migrated()) return showToast('Os flashcards ainda estão sendo preparados.', true);
        closeDrawer();
        const editing = cardId ? findCard(cardId) : null;
        const target = editing ? deckOfCard(editing)?.id || core.FREE : deckId || core.decks(appData)[0]?.id || core.FREE;
        const node = document.createElement('aside');
        node.className = 'fc-drawer'; node.setAttribute('role', 'dialog'); node.setAttribute('aria-modal', 'false'); node.setAttribute('aria-labelledby', 'fcDrawerTitle');
        node.innerHTML = `<header><h2 id="fcDrawerTitle">${editing ? 'Editar cartão' : 'Novo cartão'}</h2><button type="button" class="qg-round" data-x aria-label="Fechar">${B.ph('x')}</button></header>
            ${label ? `<p class="fc-from">${esc(label)}</p>` : ''}
            <label>Baralho<select class="qg-input" data-deck>${deckOptions(target)}</select></label>
            <label>Frente<textarea class="qg-input" data-front rows="3" maxlength="400" placeholder="Pergunta curta">${esc(editing?.front ?? front)}</textarea></label>
            <label>Verso<textarea class="qg-input" data-back rows="3" maxlength="800" placeholder="Resposta">${esc(editing?.back ?? back)}</textarea></label>
            <p class="qg-muted qg-sm">Enter salva${editing ? '' : ' e já abre o próximo'}. Shift+Enter quebra a linha.</p>
            <button type="button" class="qg-btn" data-save>${editing ? 'Salvar' : 'Salvar e próximo'}</button><p class="fc-made qg-muted" role="status"></p>`;
        document.body.append(node);
        B.hydrate(node);
        drawer = { node, cardId, made: 0, focus: document.activeElement };
        const front$ = node.querySelector('[data-front]'), back$ = node.querySelector('[data-back]');
        node.addEventListener('click', event => { if (event.target.closest('[data-x]')) closeDrawer(); if (event.target.closest('[data-save]')) saveDrawer(); });
        node.addEventListener('keydown', event => {
            if (event.key === 'Escape') { event.stopPropagation(); closeDrawer(); return; }
            if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
            if (event.target === front$) { event.preventDefault(); if (!back$.value.trim()) back$.focus(); else saveDrawer(); }
            else if (event.target === back$) { event.preventDefault(); saveDrawer(); }
        });
        requestAnimationFrame(() => { node.classList.add('open'); (editing || !front$.value ? front$ : back$).focus(); });
    }
    function closeDrawer() {
        if (!drawer) return;
        const { node, focus } = drawer;
        drawer = null;
        node.classList.remove('open');
        setTimeout(() => node.remove(), reduced() ? 0 : 220);
        focus?.focus?.();
    }
    function saveDrawer() {
        const d = drawer; if (!d) return;
        const node = d.node, deckId = node.querySelector('[data-deck]').value, front = node.querySelector('[data-front]').value, back = node.querySelector('[data-back]').value;
        const candidate = core.normalizeCandidate({ front, back });
        if (!candidate) return showToast('Escreva a frente e o verso (diferentes).', true);
        const before = structuredClone(box());
        if (d.cardId) {
            const card = findCard(d.cardId);
            if (!card) return showToast('Este cartão não existe mais.', true);
            const changed = core.key(card.front) !== core.key(candidate.front) || core.key(card.back) !== core.key(candidate.back);
            Object.assign(card, candidate, { deckId, updatedAt: Date.now() });
            // Reescrever um cartão teimoso dá a ele um recomeço.
            const state = box().states[card.id];
            if (changed && core.stubborn(state)) state.misses = 0;
            if (!persist('Cartão salvo.')) { appData.flashcards = before; return; }
            closeDrawer(); afterChange();
            return;
        }
        const result = core.addCard(appData, { deckId, ...candidate, makeId: UI.uid, sourceLabel: 'Criado por você' });
        if (!result.created) return showToast(result.reason === 'duplicate' ? 'Essa pergunta já existe neste baralho.' : 'Confira a frente e o verso.', true);
        if (!persist()) { appData.flashcards = before; return; }
        d.made++;
        node.querySelector('[data-front]').value = ''; node.querySelector('[data-back]').value = '';
        node.querySelector('.fc-made').textContent = `${plural(d.made, 'cartão criado', 'cartões criados')} agora.`;
        node.querySelector('[data-front]').focus();
        afterChange();
    }
    function afterChange() {
        if (isOpen()) render();
        if (manageState) drawManage();
        if (run) draw();
        updateDashboard();
    }

    /* ---------- Gerenciar: lista, busca, mover e excluir ---------- */
    let manageState = null;
    function manage({ deckId = '', stubbornOnly = false } = {}) {
        const all = core.decks(appData), deck = all.find(item => item.id === deckId);
        const node = UI.modal('fcManage', stubbornOnly ? 'Cartões teimosos' : deck ? DECK_LABEL(deck) : 'Cartões', `<div class="fc-manage">
            <div class="fc-tools"><label class="fc-search">${B.ph('magnifying-glass')}<input class="qg-input" type="search" data-q placeholder="Buscar na frente ou no verso" aria-label="Buscar cartões"></label>
            ${stubbornOnly ? '' : `<button type="button" class="qg-btn light" data-m="add">${B.ph('plus')} Cartão</button>${deck && !deck.free ? `<button type="button" class="qg-btn light" data-m="ai">${B.ph('sparkle')} Criar com IA</button>` : ''}`}</div>
            <div class="fc-bulk" hidden><b data-count></b><select class="qg-input" data-move aria-label="Mover para">${`<option value="">Mover para…</option>${deckOptions('')}`}</select><button type="button" class="qg-btn light" data-m="move">Mover</button><button type="button" class="qg-btn light fc-danger" data-m="delete">${B.ph('trash')} Excluir</button></div>
            <div class="fc-rows" data-rows></div></div>`, '<button type="button" class="qg-btn" data-close>Fechar</button>', true);
        manageState = { node, deckId, stubbornOnly, selected: new Set() };
        node.addEventListener('king-close', () => { manageState = null; if (isOpen()) render(); });
        node.querySelector('[data-q]').addEventListener('input', drawManage);
        node.addEventListener('change', event => {
            const check = event.target.closest('[data-pick]');
            if (check) { check.checked ? manageState.selected.add(check.dataset.pick) : manageState.selected.delete(check.dataset.pick); bulkBar(); }
            if (event.target.matches('[data-all]')) { node.querySelectorAll('[data-pick]').forEach(box => { box.checked = event.target.checked; event.target.checked ? manageState.selected.add(box.dataset.pick) : manageState.selected.delete(box.dataset.pick); }); bulkBar(); }
        });
        node.addEventListener('click', event => {
            const button = event.target.closest('[data-m]'); if (!button) return;
            const action = button.dataset.m, id = button.closest('[data-card]')?.dataset.card;
            if (action === 'add') openDrawer({ deckId: deckId || core.FREE });
            if (action === 'ai' && deck) suggest({ deckId: deck.id });
            if (action === 'edit') openDrawer({ cardId: id });
            if (action === 'remove') removeCards([id]);
            if (action === 'delete') removeCards([...manageState.selected]);
            if (action === 'move') moveCards([...manageState.selected], node.querySelector('[data-move]').value);
        });
        drawManage();
    }
    function cardsFor(state) {
        const list = core.decks(appData), query = core.key(state.node.querySelector('[data-q]').value);
        return box().cards.filter(card => {
            const deck = core.deckOf(appData, card, list);
            if (!deck) return false;
            if (state.stubbornOnly ? !core.stubborn(box().states[card.id]) : deck.id !== state.deckId) return false;
            return !query || core.key(`${card.front} ${card.back}`).includes(query);
        });
    }
    function status(card) {
        const state = box().states[card.id];
        if (core.isNew(state)) return 'Novo';
        const when = Number(state.dueAt) <= Date.now() ? 'Vencido' : `Volta em ${day(state.dueAt)}`;
        return core.stubborn(state) ? `${when} · teimoso (${state.misses} erros)` : when;
    }
    function drawManage() {
        const state = manageState; if (!state) return;
        const cards = cardsFor(state);
        for (const id of [...state.selected]) if (!cards.some(card => card.id === id)) state.selected.delete(id);
        state.node.querySelector('[data-rows]').innerHTML = cards.length ? `<label class="fc-all"><input type="checkbox" data-all> Selecionar todos (${cards.length})</label>${cards.map(card => `<div class="fc-row" data-card="${esc(card.id)}"><input type="checkbox" data-pick="${esc(card.id)}" aria-label="Selecionar cartão"${state.selected.has(card.id) ? ' checked' : ''}><div><b>${esc(card.front)}</b><p>${esc(card.back)}</p><small class="qg-muted">${esc(status(card))}${card.fromError ? ' · veio do erro' : card.sourceLabel && card.sourceLabel !== 'Criado por você' ? ` · ${esc(card.sourceLabel)}` : ''}${card.oldDeck ? ` · antes em “${esc(card.oldDeck)}”` : ''}</small></div><div class="fc-row-actions"><button type="button" class="qs-link" data-m="edit">Editar</button><button type="button" class="qs-link fc-danger" data-m="remove">Excluir</button></div></div>`).join('')}` : '<p class="qg-muted">Nenhum cartão aqui.</p>';
        B.hydrate(state.node);
        bulkBar();
    }
    function bulkBar() {
        const state = manageState, n = state.selected.size, bar = state.node.querySelector('.fc-bulk');
        bar.hidden = !n; bar.querySelector('[data-count]').textContent = `${plural(n, 'selecionado', 'selecionados')}`;
    }
    function removeCards(ids) {
        ids = ids.filter(Boolean);
        if (!ids.length) return;
        const before = structuredClone(box()), set = new Set(ids);
        box().cards = box().cards.filter(card => !set.has(card.id));
        for (const id of ids) delete box().states[id];
        if (!persist()) { appData.flashcards = before; return; }
        mostrarDesfazer(ids.length === 1 ? 'Cartão excluído.' : `${ids.length} cartões excluídos.`, () => { appData.flashcards = before; persist(); afterChange(); });
        afterChange();
    }
    function moveCards(ids, deckId) {
        if (!ids.length || !deckId) return showToast('Escolha para onde mover.', true);
        const before = structuredClone(box()), set = new Set(ids);
        for (const card of box().cards) if (set.has(card.id)) Object.assign(card, { deckId, updatedAt: Date.now() });
        if (!persist(`${plural(ids.length, 'cartão movido', 'cartões movidos')}.`)) { appData.flashcards = before; return; }
        manageState.selected.clear(); afterChange();
    }

    /* ---------- sugestões da IA (depois de estudar, ou num baralho) ---------- */
    function sourceFor(subject, topic) {
        const points = Check?.items ? Check.items(topic).map(item => item.nome).filter(Boolean) : [];
        const notas = window.KingCadernosCore ? window.KingCadernosCore.ensure(appData).notas.filter(n => String(n.topicId) === String(topic.id)) : [];
        const notes = [...notas.map(n => `${n.titulo || ''}: ${n.texto || ''}`), ...(topic.caderno?.paginas || []).map(page => `${page.titulo || ''}: ${page.texto || ''}`)].join('\n').trim();
        const text = [points.length ? `Tópicos do conteúdo: ${points.join('; ')}.` : '', topic.contexto || '', notes].filter(Boolean).join('\n').slice(0, 12000);
        return text.length >= 60 && notes ? { sourceType: 'text', sourceLabel: `Estudo de ${topic.nome}`.slice(0, 100), source: text } : { sourceType: 'topic', sourceLabel: 'Conteúdo do checklist', source: text };
    }
    async function suggest({ deckId, choices = [], title = 'Criar cartões deste estudo', generate = null, notebook = '', label = 'Sugestão da IA' }) {
        if (!migrated()) return;
        const all = core.decks(appData);
        let deck = all.find(item => item.id === deckId);
        if (!deck || deck.free) return showToast('Escolha um conteúdo para a IA sugerir cartões.', true);
        const node = UI.modal('fcSuggest', title, `<div class="fc-suggest">${choices.length > 1 ? `<label>Conteúdo<select class="qg-input" data-topic>${choices.map(id => all.find(item => item.id === id)).filter(Boolean).map(item => `<option value="${esc(item.id)}"${item.id === deck.id ? ' selected' : ''}>${esc(DECK_LABEL(item))}</option>`).join('')}</select></label>` : `<p class="fc-from">${esc(DECK_LABEL(deck))}</p>`}<p class="qg-muted" data-status role="status"></p><div class="fc-cands" data-list></div></div>`,
            '<button type="button" class="qg-btn light" data-close>Fechar</button><button type="button" class="qg-btn" data-all disabled>Aceitar todos</button>', true);
        let list = [], ticket = 0;
        const statusLine = text => { node.querySelector('[data-status]').textContent = text; };
        const draw = () => {
            node.querySelector('[data-list]').innerHTML = list.map((item, i) => `<div class="fc-cand ${item.state}" data-i="${i}">${item.state === 'saved' ? `<p><b>${esc(item.front)}</b><span>${esc(item.back)}</span></p><span class="fc-ok">${B.ph('check')} Salvo</span>` : item.state === 'gone' ? '' : `<label>Frente<input class="qg-input" data-f value="${esc(item.front)}" maxlength="400"></label><label>Verso<textarea class="qg-input" data-b rows="2" maxlength="800">${esc(item.back)}</textarea></label><div class="qg-row"><button type="button" class="qg-btn light" data-c="drop" aria-label="Descartar">${B.ph('x')} Descartar</button><button type="button" class="qg-btn" data-c="keep">${B.ph('check')} Aceitar</button></div>`}</div>`).join('');
            node.querySelector('[data-all]').disabled = !list.some(item => item.state === 'open');
            B.hydrate(node);
        };
        const read = i => { const row = node.querySelector(`[data-i="${i}"]`); if (row?.querySelector('[data-f]')) { list[i].front = row.querySelector('[data-f]').value; list[i].back = row.querySelector('[data-b]').value; } };
        const keep = indexes => {
            const before = structuredClone(box());
            let saved = 0;
            for (const i of indexes) { read(i); const result = core.addCard(appData, { deckId: deck.id, front: list[i].front, back: list[i].back, makeId: UI.uid, sourceLabel: label, ...(notebook ? { notebook } : {}) }); if (result.created) { list[i].state = 'saved'; saved++; } else if (result.reason === 'duplicate') list[i].state = 'gone'; }
            if (saved && !persist()) { appData.flashcards = before; list.forEach(item => { if (item.state === 'saved') item.state = 'open'; }); }
            draw(); afterChange();
            if (!list.some(item => item.state === 'open')) statusLine(`${plural(list.filter(item => item.state === 'saved').length, 'cartão salvo', 'cartões salvos')} em ${deck.name}.`);
        };
        node.addEventListener('click', event => {
            const button = event.target.closest('[data-c]'), i = Number(button?.closest('[data-i]')?.dataset.i);
            if (button?.dataset.c === 'keep') keep([i]);
            if (button?.dataset.c === 'drop') { list[i].state = 'gone'; draw(); }
            if (event.target.closest('[data-all]')) keep(list.map((item, index) => item.state === 'open' ? index : -1).filter(index => index >= 0));
        });
        const load = async () => {
            const mine = ++ticket, subject = subjectById(deck.subjectId), topic = topicOf(deck);
            list = []; draw();
            if (!subject || !topic) return statusLine('Este conteúdo não existe mais.');
            statusLine(generate ? 'A IA está lendo só o seu caderno…' : 'A IA está sugerindo cartões curtos…');
            try {
                await window.kingGeminiReady;
                if (!window.kingGemini?.generateFlashcards) throw new Error('A IA não está disponível agora. Você pode criar cartões à mão.');
                const result = generate ? await generate() : await window.kingGemini.generateFlashcards({ subject: subject.subject, topic: topic.nome, ...sourceFor(subject, topic), count: 8, level: 'enem', type: 'misto' });
                if (mine !== ticket) return;
                list = core.validateCandidates(result, box().cards.filter(card => card.deckId === deck.id), generate ? 10 : 8).map(item => ({ ...item, state: 'open' }));
                statusLine(list.length ? 'Aceite, edite ou descarte cada um. Nada é salvo sem você aceitar.' : 'A IA não trouxe cartões novos para este conteúdo.');
                draw();
            } catch (error) {
                if (mine !== ticket) return;
                statusLine(/https?:|AIza|Bearer|Firebase|API key|models\//i.test(String(error?.message)) ? 'A IA não conseguiu responder agora. Confira a internet e tente de novo.' : String(error?.message || 'A IA não conseguiu responder agora.').slice(0, 200));
            }
        };
        node.querySelector('[data-topic]')?.addEventListener('change', event => { deck = all.find(item => item.id === event.target.value) || deck; load(); });
        load();
    }
    /* Depois de salvar uma sessão de estudo: um ou mais conteúdos estudados. */
    function fromStudy(rows = []) {
        if (!migrated()) return;
        const ids = [...new Set(rows.filter(row => row.topicId).map(row => core.topicDeck(row.topicId)))];
        if (ids.length) suggest({ deckId: ids[0], choices: ids });
    }
    function pickForAi() {
        const all = core.decks(appData).filter(deck => !deck.free);
        if (!all.length) return showToast('Cadastre uma matéria primeiro.', true);
        const node = UI.modal('fcAiPick', 'Criar com IA', `<label>Conteúdo<select class="qg-input" data-pick>${appData.cycleItems.map(subject => `<optgroup label="${esc(subject.subject)}">${all.filter(deck => deck.subjectId === String(subject.id)).map(deck => `<option value="${esc(deck.id)}">${esc(deck.name)}</option>`).join('')}</optgroup>`).join('')}</select></label>`, '<button type="button" class="qg-btn" data-go>Sugerir cartões</button>');
        node.querySelector('[data-go]').addEventListener('click', () => { const id = node.querySelector('[data-pick]').value; node.close(); suggest({ deckId: id }); });
    }
    /* Botão do Caderno de Erros: abre o painel já preenchido. */
    function fromError(errorId) {
        const item = (appData.cadernoErrosItems || []).find(entry => String(entry.id) === String(errorId));
        if (!item) return showToast('Este erro não está mais disponível.', true);
        const subject = window.KingErros?.subjectOf?.(item), topic = subject ? window.KingErros?.topicOf?.(item, subject) : null, made = core.cardFromError(item);
        showSection('flashcards');
        openDrawer({ deckId: topic ? core.topicDeck(topic.id) : core.FREE, front: made?.front || `O que errei em ${item.assunto || 'esta questão'}?`, back: made?.back || '', label: 'Do Caderno de Erros' });
    }

    /* ---------- revisão em tela cheia ---------- */
    let run = null;
    function study({ deckIds = null, ids = null, title = 'Flashcards' } = {}) {
        if (!migrated()) return showToast('Os flashcards ainda estão sendo preparados.', true);
        if (!ids) syncHighlights({ quiet: true });
        const list = ids || core.queue(appData, { deckIds }).items.map(row => row.card.id);
        if (!list.length) return showToast('Nenhum cartão para agora.');
        close();
        const node = document.createElement('div');
        node.className = 'qs-screen fc-screen'; node.setAttribute('role', 'dialog'); node.setAttribute('aria-modal', 'true'); node.setAttribute('aria-label', title);
        document.body.append(node);
        document.documentElement.classList.add('tr-open');
        run = { node, ids: [...list], index: 0, title, startedAt: Date.now(), focus: document.activeElement, history: [], results: [], missed: new Map(), flipped: false, writing: false, ink: '', busy: false };
        node.addEventListener('click', onClick);
        document.addEventListener('keydown', onKey);
        draw();
    }
    function close() {
        if (!run) return;
        const { node, focus } = run;
        document.removeEventListener('keydown', onKey);
        node.remove(); run = null;
        document.documentElement.classList.remove('tr-open');
        focus?.focus?.();
        if (isOpen()) render();
        refreshOthers(); updateDashboard();
    }
    function draw() {
        const r = run; if (!r) return;
        while (r.index < r.ids.length && !findCard(r.ids[r.index])) r.ids.splice(r.index, 1);
        if (r.index >= r.ids.length) return finish();
        const card = findCard(r.ids[r.index]), deck = deckOfCard(card) || core.decks(appData).at(-1), state = box().states[card.id], subject = subjectById(deck.subjectId || card.subjectId);
        const stubborn = core.stubborn(state), progress = r.index / r.ids.length;
        r.node.innerHTML = `<header class="qs-top fc-top"><button type="button" class="qg-round" data-fc="quit" aria-label="Sair">${B.ph('x')}</button><div class="fc-bar" aria-hidden="true"><i style="transform:scaleX(${progress})"></i></div><b class="qg-n" aria-live="polite">${r.index + 1} de ${r.ids.length}</b><button type="button" class="qg-round" data-fc="undo-last" aria-label="Desfazer o último"${r.history.length ? '' : ' disabled'}>${B.ph('arrow-counter-clockwise')}</button></header>
            <div class="fc-stage" ${colorOf(subject)}>
                <div class="fc-drag" data-drag><div class="fc-card${r.flipped ? ' flipped' : ''}" data-card-face tabindex="0" role="button" aria-label="${r.flipped ? 'Verso. Toque para ver a frente.' : 'Frente. Toque para virar.'}">
                    <div class="fc-face fc-front"><small>${esc(deck.free ? 'Baralho livre' : `${deck.subjectName} · ${deck.name}`)}${core.isNew(state) ? ' · novo' : ''}</small>${stubborn ? `<span class="fc-stub">${B.ph('warning')} Teimoso · errou ${state.misses} vezes</span>` : ''}<p>${esc(card.front)}</p></div>
                    <div class="fc-face fc-back"><small>Resposta</small><div class="fc-answer${r.ink ? ' with-ink' : ''}"><p>${esc(card.back)}</p>${r.ink ? `<figure><img src="${r.ink}" alt="O que você escreveu"><figcaption>Sua resposta</figcaption></figure>` : ''}</div></div>
                    <i class="fc-tint ok" aria-hidden="true"></i><i class="fc-tint bad" aria-hidden="true"></i>
                </div></div>
                ${stubborn ? `<div class="fc-stubacts"><button type="button" class="qs-link fc-rewrite" data-fc="rewrite">${B.ph('pencil-simple')} Reescrever este cartão</button>${deck.topicId && window.KingCadernos ? `<button type="button" class="qs-link" data-fc="caderno">${B.ph('books')} Abrir o caderno do assunto</button>` : ''}</div>` : ''}
                ${r.writing && !r.flipped ? `<div class="fc-ink"><canvas data-ink aria-label="Área para escrever a resposta com a caneta ou o dedo"></canvas><button type="button" class="qs-link" data-fc="ink-clear">Apagar</button></div>` : ''}
            </div>
            <footer class="qs-foot fc-foot">${r.flipped
                ? `<button type="button" class="qg-btn fc-no" data-fc="again">Errei <kbd>1</kbd></button><button type="button" class="qg-btn fc-yes" data-hold>Acertei <kbd>2</kbd><small>segure para Fácil</small><i aria-hidden="true"></i></button>`
                : `${r.writing ? '' : `<button type="button" class="qg-btn light" data-fc="write">${B.ph('pencil-line')} Responder escrevendo</button>`}<button type="button" class="qg-btn" data-fc="flip">Virar <kbd>espaço</kbd></button>`}</footer>`;
        B.hydrate(r.node);
        bindDrag(); bindHold(); if (r.writing && !r.flipped) bindInk();
        r.node.querySelector('[data-card-face]')?.focus({ preventScroll: true });
    }
    function flip() {
        const r = run; if (!r || r.busy) return;
        if (!r.flipped && r.writing) { const canvas = r.node.querySelector('[data-ink]'); if (canvas?.dataset.drawn) r.ink = canvas.toDataURL('image/png'); }
        r.flipped = !r.flipped;
        const face = r.node.querySelector('[data-card-face]');
        // Vira o cartão que já está na tela (animação), depois redesenha os botões.
        face?.classList.toggle('flipped', r.flipped);
        setTimeout(() => { if (run === r) draw(); }, reduced() ? 0 : 320);
    }
    function grade(rating) {
        const r = run; if (!r || !r.flipped || r.busy) return;
        const id = r.ids[r.index], card = findCard(id); if (!card) return;
        const before = box().states[id], now = Date.now(), deck = deckOfCard(card);
        const next = core.review(before, rating, now, core.config(appData));
        box().states[id] = next;
        const entry = { id: UI.uid('review'), cardId: id, rating, at: now, ...(deck?.topicId ? { topicId: deck.topicId } : {}) };
        box().reviews.push(entry);
        if (box().reviews.length > 5000) box().reviews = box().reviews.slice(-5000);
        if (!persist()) { if (before) box().states[id] = before; else delete box().states[id]; box().reviews = box().reviews.filter(item => item !== entry); return; }
        r.history.push({ id, before, entry, missed: rating === 'again' });
        r.results.push({ id, rating });
        if (rating === 'again') r.missed.set(id, (r.missed.get(id) || 0) + 1);
        r.busy = true;
        const drag = r.node.querySelector('[data-drag]'), out = rating === 'again' ? -1 : 1;
        const done = () => { if (run !== r) return; r.busy = false; r.index++; r.flipped = false; r.writing = false; r.ink = ''; draw(); };
        if (reduced() || !drag) return done();
        drag.style.transition = 'transform .28s ease-in, opacity .28s ease-in';
        drag.style.transform = `translateX(${out * 120}vw) rotate(${out * 18}deg)`; drag.style.opacity = '0';
        setTimeout(done, 280);
    }
    function undoLast() {
        const r = run; if (!r || r.busy || !r.history.length) return;
        const last = r.history.pop(), backup = structuredClone(box());
        if (last.before) box().states[last.id] = last.before; else delete box().states[last.id];
        const at = box().reviews.lastIndexOf(last.entry);
        if (at >= 0) box().reviews.splice(at, 1);
        if (!persist()) { appData.flashcards = backup; r.history.push(last); return; }
        r.results.pop();
        if (last.missed) { const n = (r.missed.get(last.id) || 1) - 1; n ? r.missed.set(last.id, n) : r.missed.delete(last.id); }
        r.index = Math.max(0, r.index - 1); r.flipped = true; r.writing = false; r.ink = '';
        draw();
    }
    /* Depois de virar: arrastar para a direita = acertei, para a esquerda = errei. Toque sem arrastar vira. */
    function bindDrag() {
        const r = run, drag = r.node.querySelector('[data-drag]'), face = r.node.querySelector('[data-card-face]');
        if (!drag) return;
        let start = null, dx = 0;
        const tint = (side, value) => { const node = face.querySelector(`.fc-tint.${side}`); if (node) node.style.opacity = String(value); };
        drag.addEventListener('pointerdown', event => {
            if (r.busy || (event.pointerType === 'mouse' && event.button !== 0)) return;
            start = { x: event.clientX, y: event.clientY, id: event.pointerId }; dx = 0;
            drag.setPointerCapture(event.pointerId); drag.style.transition = 'none';
        });
        drag.addEventListener('pointermove', event => {
            if (!start || event.pointerId !== start.id || !r.flipped) return;
            dx = event.clientX - start.x;
            drag.style.transform = `translateX(${dx}px) rotate(${dx / 22}deg)`;
            tint('ok', Math.max(0, Math.min(1, dx / 140))); tint('bad', Math.max(0, Math.min(1, -dx / 140)));
        });
        const end = event => {
            if (!start || event.pointerId !== start.id) return;
            const moved = Math.abs(dx), wasStart = start; start = null;
            if (r.flipped && moved > 110) return grade(dx > 0 ? 'good' : 'again');
            drag.style.transition = 'transform .22s ease-out'; drag.style.transform = ''; tint('ok', 0); tint('bad', 0);
            if (event.type === 'pointerup' && moved < 8 && Math.abs(event.clientY - wasStart.y) < 8) flip();
        };
        drag.addEventListener('pointerup', end);
        drag.addEventListener('pointercancel', end);
    }
    /* Segurar "Acertei" por 0,5 s = Fácil. Toque curto = Acertei. Teclado: Enter = Acertei. */
    function bindHold() {
        const button = run.node.querySelector('[data-hold]');
        if (!button) return;
        let timer = 0, easy = false, pressed = false;
        button.addEventListener('pointerdown', event => {
            if (event.pointerType === 'mouse' && event.button !== 0) return;
            pressed = true; easy = false; button.classList.add('holding');
            timer = setTimeout(() => { easy = true; button.classList.add('easy'); button.querySelector('small').textContent = 'Fácil!'; }, 500);
        });
        const stop = event => {
            if (!pressed) return;
            pressed = false; clearTimeout(timer); button.classList.remove('holding');
            if (event.type === 'pointerup') grade(easy ? 'easy' : 'good');
            else { button.classList.remove('easy'); }
        };
        button.addEventListener('pointerup', stop);
        button.addEventListener('pointercancel', stop);
        button.addEventListener('pointerleave', stop);
        button.addEventListener('click', event => { if (event.detail === 0) grade('good'); });
    }
    /* "Responder escrevendo": caneta ou dedo, com pressão quando houver. */
    function bindInk() {
        const canvas = run.node.querySelector('[data-ink]');
        if (!canvas) return;
        const ratio = window.devicePixelRatio || 1, rect = canvas.getBoundingClientRect();
        canvas.width = Math.round(rect.width * ratio); canvas.height = Math.round(rect.height * ratio);
        const ctx = canvas.getContext('2d');
        ctx.scale(ratio, ratio); ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = getComputedStyle(canvas).color;
        let last = null;
        canvas.addEventListener('pointerdown', event => { last = { x: event.offsetX, y: event.offsetY }; canvas.setPointerCapture(event.pointerId); });
        canvas.addEventListener('pointermove', event => {
            if (!last) return;
            ctx.lineWidth = event.pointerType === 'pen' ? 1 + (event.pressure || 0.5) * 3.5 : 2.6;
            ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(event.offsetX, event.offsetY); ctx.stroke();
            last = { x: event.offsetX, y: event.offsetY }; canvas.dataset.drawn = '1';
        });
        const stop = () => { last = null; };
        canvas.addEventListener('pointerup', stop); canvas.addEventListener('pointercancel', stop);
    }
    function finish() {
        const r = run, seconds = Math.round((Date.now() - r.startedAt) / 1000), right = r.results.filter(item => item.rating !== 'again').length, total = r.results.length;
        const worst = [...r.missed].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => ({ card: findCard(id), n })).filter(item => item.card);
        r.node.innerHTML = `<header class="qs-top fc-top"><button type="button" class="qg-round" data-fc="quit" aria-label="Fechar">${B.ph('x')}</button><div class="fc-bar" aria-hidden="true"><i style="transform:scaleX(1)"></i></div></header>
            <div class="fc-end"><h1>${total ? 'Sessão feita' : 'Nada revisado desta vez'}</h1>
            <div class="fc-facts"><div>${B.ph('clock')}<b class="qg-n">${UI.hm(seconds)}</b><span>de revisão</span></div><div>${B.ph('check-circle')}<b class="qg-n">${right}/${total}</b><span>acertos</span></div><div>${B.ph('warning')}<b class="qg-n">${r.missed.size}</b><span>${r.missed.size === 1 ? 'cartão errado' : 'cartões errados'}</span></div></div>
            ${worst.length ? `<h2>Mais errados</h2><ol class="fc-worst">${worst.map(item => `<li><b>${esc(item.card.front)}</b><span>${esc(item.card.back)}</span></li>`).join('')}</ol>` : ''}
            <div class="qg-row fc-end-actions">${r.missed.size ? `<button type="button" class="qg-btn light" data-fc="again-missed">${B.ph('arrows-clockwise')} Revisar os errados de novo</button>` : ''}<button type="button" class="qg-btn" data-fc="quit">Concluir</button></div></div>`;
        B.hydrate(r.node);
        if (right && total && right / total >= 0.8) B.celebrate?.();
    }
    function onClick(event) {
        const button = event.target.closest('[data-fc]'), r = run;
        if (!button || !r) return;
        const action = button.dataset.fc;
        if (action === 'quit') close();
        if (action === 'flip') flip();
        if (action === 'again') grade('again');
        if (action === 'undo-last') undoLast();
        if (action === 'write') { r.writing = true; draw(); }
        if (action === 'ink-clear') { r.ink = ''; draw(); }
        if (action === 'rewrite') openDrawer({ cardId: r.ids[r.index] });
        if (action === 'caderno') { const d = deckOfCard(findCard(r.ids[r.index])); if (d?.topicId) window.KingCadernos.abrirSobre(d.subjectId, d.topicId); }
        if (action === 'again-missed') { const ids = [...r.missed.keys()]; close(); study({ ids, title: 'Revisar os errados' }); }
    }
    function onKey(event) {
        const r = run;
        if (!r || event.defaultPrevented || drawer || document.querySelector('.modal-overlay.active')) return;
        const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName);
        if (event.key === 'Escape') { event.preventDefault(); close(); return; }
        if (typing || !r.node.querySelector('[data-card-face]')) return;
        if ((event.key === 'z' && (event.ctrlKey || event.metaKey)) || event.key === 'u') { event.preventDefault(); undoLast(); return; }
        if (event.key === ' ' || (event.key === 'Enter' && event.target.matches('[data-card-face], body'))) { event.preventDefault(); flip(); return; }
        if (!r.flipped) return;
        const rating = { 1: 'again', 2: 'good', 3: 'easy' }[event.key];
        if (rating) { event.preventDefault(); grade(rating); }
    }

    /* ---------- cliques da tela principal ---------- */
    root.addEventListener('click', event => {
        const button = event.target.closest('[data-fc]');
        if (!button) return;
        const action = button.dataset.fc, deckId = button.closest('[data-deck]')?.dataset.deck;
        if (action === 'study') study();
        if (action === 'study-deck') study({ deckIds: [deckId] });
        if (action === 'manage') manage({ deckId });
        if (action === 'stubborn') manage({ stubbornOnly: true });
        if (action === 'add') openDrawer({ deckId: deckId || '' });
        if (action === 'ai') suggest({ deckId });
        if (action === 'ai-pick') pickForAi();
        if (action === 'settings') settings();
        if (action === 'undo') undoMigration();
        if (action === 'redo') redo();
        if (action === 'restore') restoreTrash(button.dataset.id);
        if (action === 'expand') { const id = button.dataset.subject; expanded.has(id) ? expanded.delete(id) : expanded.add(id); render(); }
    });
    window.addEventListener('king-master-auth-ready', () => setTimeout(migrateNow, 4000));
    window.KingFlashcards = { render, updateDashboard, syncHighlights, fromNotebook, study, create: openDrawer, manage, fromError, fromStudy, suggest, syncErrors, migrate: migrateNow, undo: undoMigration, settings };
    if (isOpen()) render(); else updateDashboard();
})();
