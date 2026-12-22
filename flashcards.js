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

    const fromNotebook = ({ alvos = [], notebook = '' } = {}) => migrated() ? core.fromNotebook(appData, { alvos, notebook }) : 0;

    /* ---------- cartões prontos dos cadernos (cadernos/flashcards.json): só entram quando você clica ---------- */
    let prontos = null, prontosEm = 0;
    async function loadReady() {
        if (prontos && Date.now() - prontosEm < 60000) return prontos;
        try {
            const r = await fetch(`cadernos/flashcards.json?t=${Date.now()}`, { cache: 'no-store' });
            if (r.ok) { prontos = await r.json(); prontosEm = Date.now(); }
        } catch { /* sem internet: fica o que já tinha */ }
        return prontos;
    }
    const ready = (assunto = '') => prontos && migrated() ? core.readyCards(appData, prontos, Check?.items).filter(row => !assunto || row.assunto === assunto) : [];
    function addReady(assunto = '') {
        const rows = ready(assunto);
        if (!rows.length) return 0;
        const before = structuredClone(box()), names = new Map(core.decks(appData).map(deck => [deck.id, deck.name]));
        const made = core.addReady(appData, rows, { makeId: UI.uid, labelOf: row => `Caderno: ${names.get(row.deckId) || ''}` });
        if (!persist(made.length ? `${plural(made.length, 'cartão adicionado', 'cartões adicionados')} aos seus Flashcards.` : 'Você já tinha esses cartões.')) { appData.flashcards = before; return 0; }
        afterChange();
        return made.length;
    }
    function readyHtml() {
        const rows = ready();
        if (!rows.length) return '';
        const cadernos = new Set(rows.map(row => row.assunto)).size;
        return `<p class="fc-note">${B.ph('cards')}<span><b>${plural(rows.length, 'cartão pronto', 'cartões prontos')}</b> de ${plural(cadernos, 'caderno', 'cadernos')} de revisão. Eles entram aos poucos, até ${core.config(appData).newPerDay} novos por dia.</span><button type="button" class="qg-btn" data-fc="add-ready">${B.ph('plus')} Adicionar</button></p>`;
    }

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
    /* Matéria como baralho fechado: vencidos, novos e a previsão de 7 dias. Tocar abre os conteúdos. */
    let openSubject = '';
    function subjectCardHtml(subject, st) {
        const id = subject ? String(subject.id) : core.FREE, name = subject ? subject.subject : 'Baralho livre', empty = !st.total;
        return `<article class="fc-deck fc-sdeck${empty ? ' empty' : ''}" ${subject ? colorOf(subject) : 'data-subject-color="outra" style="--c:var(--accent-color)"'}>
            <button type="button" class="fc-sdeck-open" data-fc="open-subject" data-subject="${esc(id)}" aria-label="Abrir ${esc(name)}"></button>
            <div class="fc-deck-top">${subject ? B.icon(subject.subject, 52) : `<span class="fc-free-icon">${B.ph('cards')}</span>`}${empty ? '' : `<span class="fc-due${st.due ? '' : ' zero'}"><b class="qg-n">${st.due}</b><small>${st.due === 1 ? 'vencido' : 'vencidos'}</small></span>`}</div>
            <h3>${esc(name)}</h3>
            <p class="fc-meta">${empty ? 'Nenhum cartão ainda' : `${plural(st.total, 'cartão', 'cartões')} · ${plural(st.new, 'novo', 'novos')}${st.stubborn ? ` · <span class="fc-bad">${plural(st.stubborn, 'teimoso', 'teimosos')}</span>` : ''}`}</p>
            ${empty ? '' : weekHtml(st.week)}
            <div class="fc-deck-actions">${empty ? `<span class="qg-muted qg-sm">Toque para ver os conteúdos</span>` : `<button type="button" class="qg-btn light" data-fc="study-subject" data-subject="${esc(id)}"${st.due + st.new ? '' : ' disabled'}>${B.ph('play')} Estudar</button>`}</div>
        </article>`;
    }
    const subjectDeckIds = id => core.decks(appData).filter(deck => id === core.FREE ? deck.free : !deck.free && deck.subjectId === String(id)).map(deck => deck.id);
    /* Mapa de erros: matéria > conteúdo; tamanho = cartões, cor = taxa de erro (90 dias). */
    function heatHtml() {
        const map = core.heatmap(appData);
        if (!map.length) return '';
        const rows = appData.cycleItems.map(subject => ({ subject, cells: map.filter(row => row.subjectId === String(subject.id)).sort((a, b) => b.cards - a.cards) })).filter(row => row.cells.length);
        const widest = Math.max(1, ...rows.map(row => row.cells.reduce((n, cell) => n + cell.cards, 0)));
        const label = { none: 'sem revisão', low: 'erra pouco', mid: 'erra às vezes', high: 'erra muito' };
        return `<section class="fc-heat" aria-labelledby="fcHeatTitle"><header><h2 id="fcHeatTitle">Mapa de erros</h2><p class="qg-muted qg-sm">Tamanho: quantos cartões. Cor: quanto você erra nos últimos 90 dias. Toque num conteúdo.</p>
            <div class="fc-heat-legend">${['low', 'mid', 'high', 'none'].map(level => `<span><i class="fc-heat-dot ${level}"></i>${label[level]}</span>`).join('')}</div></header>
            ${rows.map(({ subject, cells }) => `<div class="fc-heat-row" ${colorOf(subject)}><b class="fc-heat-sub">${B.icon(subject.subject, 22)} ${esc(subject.subject)}</b><div class="fc-heat-cells">${cells.map(cell => {
                const level = core.heatLevel(cell.rate), info = cell.rate == null ? 'sem revisão' : `${Math.round(cell.rate * 100)}% de erro`;
                return `<button type="button" class="fc-heat-cell ${level}" style="flex:0 1 calc(${Math.max(16, cell.cards / widest * 100).toFixed(1)}% - 6px)" data-fc="heat" data-deck="${esc(cell.deckId)}" aria-label="${esc(cell.name)}: ${plural(cell.cards, 'cartão', 'cartões')}, ${info}"><span>${esc(cell.name)}</span><small>${info} · ${cell.cards}</small></button>`;
            }).join('')}</div></div>`).join('')}</section>`;
    }
    function heatDetail(deckId) {
        const deck = core.decks(appData).find(item => item.id === deckId); if (!deck) return;
        const worst = core.mostMissed(appData, deckId, 6), row = core.heatmap(appData).find(item => item.deckId === deckId);
        const node = UI.modal('fcHeat', DECK_LABEL(deck), `<div class="fc-heat-detail"><p class="qg-muted">${row ? `${plural(row.cards, 'cartão', 'cartões')} · ${row.rate == null ? 'ainda sem revisão nos últimos 90 dias' : `${Math.round(row.rate * 100)}% de erro em ${plural(row.reviews, 'revisão', 'revisões')}`}` : ''}</p>
            ${worst.length ? `<h3>Cartões que você mais erra</h3><ol class="fc-worst">${worst.map(item => `<li><b>${rich(item.card.front)}</b><span>${rich(item.card.back)}</span><small class="fc-bad">${plural(item.misses, 'erro', 'erros')}</small></li>`).join('')}</ol>` : '<p>Nenhum erro registrado neste conteúdo. Bom sinal!</p>'}</div>`,
            `${deck.topicId && window.KingCadernos ? `<button type="button" class="qg-btn light" data-h="caderno">${B.ph('books')} Abrir caderno deste assunto</button>` : ''}<button type="button" class="qg-btn light" data-h="manage">Gerenciar</button><button type="button" class="qg-btn" data-h="study">${B.ph('play')} Estudar este conteúdo</button>`);
        node.addEventListener('click', event => {
            const action = event.target.closest('[data-h]')?.dataset.h; if (!action) return;
            node.close();
            if (action === 'caderno') window.KingCadernos.abrirSobre(deck.subjectId, deck.topicId);
            if (action === 'manage') manage({ deckId });
            if (action === 'study') study({ deckIds: [deckId] });
        });
    }
    function render() {
        if (!migrated()) {
            root.innerHTML = box().migrationUndone
                ? `<div class="fc-blank">${B.ph('cards')}<h2>Você desfez a troca</h2><p>Seus cartões estão guardados como eram antes. Quando quiser, volte para os Flashcards novos.</p><button type="button" class="qg-btn" data-fc="redo">Usar os Flashcards novos</button></div>`
                : `<div class="fc-blank">${B.ph('cards')}<p>Preparando seus cartões…</p></div>`;
            B.hydrate(root);
            if (!box().migrationUndone) migrateNow();
            return;
        }
        if (!prontos || Date.now() - prontosEm > 60000) { const antes = ready().length; loadReady().then(() => { if (isOpen() && ready().length !== antes) render(); }); }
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
        const sstats = core.subjectStats(appData, now), sblank = { total: 0, due: 0, new: 0, stubborn: 0, week: Array(7).fill(0) };
        const groups = appData.cycleItems.filter(subject => String(subject.id) === openSubject).map(subject => {
            const decks = all.filter(deck => deck.subjectId === String(subject.id)), used = decks.filter(deck => of(deck).total), open = expanded.has(String(subject.id));
            const shown = open ? decks : used, due = used.reduce((n, deck) => n + of(deck).due, 0), count = used.reduce((n, deck) => n + of(deck).total, 0);
            return `<section class="fc-subject" ${colorOf(subject)}><header>${B.icon(subject.subject, 34)}<h2>${esc(subject.subject)}</h2><span class="qg-muted qg-sm">${count ? `${plural(count, 'cartão', 'cartões')}${due ? ` · ${due} ${due === 1 ? 'vencido' : 'vencidos'}` : ''}` : 'sem cartões'}</span><button type="button" class="qs-link" data-fc="expand" data-subject="${esc(subject.id)}" aria-expanded="${open}">${open ? 'Só os com cartões' : `Todos os conteúdos (${decks.length})`}</button></header>
                ${shown.length ? `<div class="fc-decks">${shown.map(deck => tileHtml(deck, of(deck))).join('')}</div>` : ''}</section>`;
        }).join('');
        const free = all.find(deck => deck.free), trash = box().trash;
        root.innerHTML = `<div class="fc-head"><div><span class="workspace-kicker">RECUPERAÇÃO ATIVA</span><h1>Flashcards</h1></div><div class="qg-row"><button type="button" class="qg-btn light" data-fc="settings" aria-label="Ajustes dos flashcards">${B.ph('sliders-horizontal')}</button><button type="button" class="qg-btn light" data-fc="manage-all">${B.ph('pencil-simple')} Gerenciar</button><button type="button" class="qg-btn light" data-fc="ai-pick">${B.ph('sparkle')} Criar com IA</button><button type="button" class="qg-btn" data-fc="add">${B.ph('plus')} Cartão</button></div></div>
            ${until ? `<p class="fc-note">${B.ph('arrows-clockwise')}<span>Seus cartões passaram para os Flashcards novos. Se algo ficou estranho, dá para voltar até ${day(until)}.</span><button type="button" class="qs-link" data-fc="undo">Desfazer migração</button></p>` : ''}
            ${readyHtml()}${inboxHtml()}${hero}<div class="fc-modes"><button type="button" class="qg-btn light" data-fc="audio">${B.ph('microphone')} Ouvir</button><button type="button" class="qg-btn light" data-fc="audio-free">${B.ph('hand-palm')} Mãos livres</button><button type="button" class="qg-btn light" data-fc="challenge">${B.ph('lightning')} Desafio relâmpago</button></div>${pills ? `<div class="qg-row fc-pills">${pills}</div>` : ''}
            ${openSubject ? `<div class="fc-groups"><button type="button" class="qs-link fc-back" data-fc="close-subject">${B.ph('caret-left')} Todas as matérias</button>${openSubject === core.FREE
                ? `<section class="fc-subject" data-subject-color="outra" style="--c:var(--accent-color)"><header><span class="fc-free-icon">${B.ph('cards')}</span><h2>Baralho livre</h2><span class="qg-muted qg-sm">fora do checklist</span></header><div class="fc-decks">${tileHtml(free, of(free))}</div></section>`
                : groups}</div>`
            : `<section class="fc-shelf" aria-labelledby="fcShelf"><h2 id="fcShelf" class="fc-h2">Suas matérias</h2><div class="fc-decks fc-sgrid">${[...appData.cycleItems].sort((a, b) => !!(sstats.get(String(b.id))?.total) - !!(sstats.get(String(a.id))?.total)).map(subject => subjectCardHtml(subject, sstats.get(String(subject.id)) || sblank)).join('')}${subjectCardHtml(null, sstats.get(core.FREE) || sblank)}</div></section>${heatHtml()}`}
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
            <label>Cartões novos por dia<input class="qg-input" type="number" min="0" max="200" value="${cfg.newPerDay}" data-new><small class="qg-muted">Recomendado: 5. Cada cartão novo volta várias vezes nas semanas seguintes.</small></label>
</div>`, '<button type="button" class="qg-btn" data-save>Salvar</button>');
        node.querySelector('[data-ret]').addEventListener('input', event => { node.querySelector('[data-ret-label]').textContent = `${event.target.value}%`; });
        node.querySelector('[data-save]').addEventListener('click', () => {
            box().config = { ...box().config, limite: true, retention: Number(node.querySelector('[data-ret]').value) / 100, newPerDay: Math.max(0, Math.min(200, Math.round(Number(node.querySelector('[data-new]').value) || 0))) };
            if (persist('Ajuste salvo.')) { node.close(); render(); refreshOthers(); }
        });
    }

    /* ---------- painel lateral: criar e editar ---------- */
    let drawer = null;
    function deckOptions(selected) {
        const all = core.decks(appData);
        return appData.cycleItems.map(subject => `<optgroup label="${esc(subject.subject)}">${all.filter(deck => deck.subjectId === String(subject.id)).map(deck => `<option value="${esc(deck.id)}"${deck.id === selected ? ' selected' : ''}>${esc(deck.name)}</option>`).join('')}</optgroup>`).join('') + `<option value="${core.FREE}"${selected === core.FREE ? ' selected' : ''}>Baralho livre (fora do checklist)</option>`;
    }
    /* ---------- criar e editar: pergunta, lacuna, fórmula, V/F, imagem com áreas e foto (IA) ---------- */
    const TYPES = [['qa', 'Pergunta'], ['cloze', 'Lacuna'], ['formula', 'Fórmula'], ['tf', 'V ou F'], ['occlusion', 'Imagem'], ['photo', 'Foto (IA)']];
    const TIPS = {
        qa: 'Enter salva e já abre o próximo. Shift+Enter quebra a linha.',
        cloze: 'Ponha {{ }} em volta do que esconder. Cada {{ }} vira um cartão. Dica opcional: {{resposta::dica}}.',
        formula: 'Escreva a fórmula entre $ $. Ex.: $v = \\frac{\\Delta s}{\\Delta t}$',
        tf: 'Escreva uma frase e diga se ela é verdadeira ou falsa.',
        occlusion: 'Escolha a imagem e arraste (dedo, caneta ou mouse) sobre o que quer esconder. Cada área vira um cartão.',
        photo: 'Tire ou escolha uma foto do caderno (pode ser à mão). A IA lê e sugere cartões só com o que estiver nela. Nada é salvo sem você aceitar.'
    };
    function fieldsHtml(type, editing, { front = '', back = '' } = {}) {
        const f = esc(editing?.front ?? front), b = esc(editing?.back ?? back);
        if (type === 'cloze') return `<label>Texto com lacunas<textarea class="qg-input" data-cloze rows="4" maxlength="600" placeholder="A água ferve a {{100 °C}} ao nível do {{mar}}.">${esc(editing?.cloze?.text ?? front)}</textarea></label>`;
        if (type === 'tf') return `<label>Frase<textarea class="qg-input" data-front rows="3" maxlength="400" placeholder="A Lua tem luz própria.">${f}</textarea></label>
            <div class="fc-tfpick" role="radiogroup" aria-label="A frase é"><label><input type="radio" name="fcTruth" value="1"${editing?.tf === true ? ' checked' : ''}> Verdadeira</label><label><input type="radio" name="fcTruth" value="0"${editing?.tf === false ? ' checked' : ''}> Falsa</label></div>
            <label>Por quê (opcional)<input class="qg-input" data-why maxlength="300" value="${esc(String(editing?.back || '').replace(/^(Verdadeiro|Falso)( — )?/, ''))}" placeholder="Ela reflete a luz do Sol."></label>`;
        if (type === 'occlusion' && editing) return `<p class="qg-muted">Área ${editing.occlusion.target + 1} da imagem. Mude a resposta desta área:</p><label>Resposta<input class="qg-input" data-back maxlength="120" value="${b}"></label>`;
        if (type === 'occlusion') return `<label>Nome da imagem<input class="qg-input" data-title maxlength="80" placeholder="Ex.: Célula animal"></label>
            <label class="qg-btn light fc-file">${B.ph('image')} Escolher imagem<input type="file" accept="image/*" data-occ-file hidden></label>
            <div class="fc-occ-edit" data-occ hidden><img alt="Imagem escolhida"><div data-occ-rects></div></div><ol class="fc-occ-list" data-occ-list></ol>`;
        if (type === 'photo') return `<label class="qg-btn light fc-file">${B.ph('image')} Tirar ou escolher foto<input type="file" accept="image/*" capture="environment" data-photo hidden></label><figure class="fc-photo" data-photo-prev hidden><img alt="Foto escolhida"></figure>
            <button type="button" class="qg-btn" data-read disabled>${B.ph('sparkle')} Ler com a IA</button>`;
        const formula = type === 'formula';
        return `<label>Frente<textarea class="qg-input" data-front rows="3" maxlength="400" placeholder="${formula ? 'Área do círculo' : 'Pergunta curta'}">${f}</textarea></label>
            <label>Verso<textarea class="qg-input" data-back rows="3" maxlength="800" placeholder="${formula ? '$A = \\pi r^2$' : 'Resposta'}">${b}</textarea></label>`;
    }
    function openDrawer({ deckId = '', cardId = '', front = '', back = '', label = '', type = '' } = {}) {
        if (!migrated()) return showToast('Os flashcards ainda estão sendo preparados.', true);
        closeDrawer();
        const editing = cardId ? findCard(cardId) : null;
        const target = editing ? core.decks(appData).find(deck => deck.id === editing.deckId)?.id || core.FREE : deckId || core.decks(appData)[0]?.id || core.FREE;
        const kind = editing ? editing.cloze === true ? 'qa' : core.typeOf(editing) : TYPES.some(([id]) => id === type) ? type : 'qa';
        const node = document.createElement('aside');
        node.className = 'fc-drawer'; node.setAttribute('role', 'dialog'); node.setAttribute('aria-modal', 'false'); node.setAttribute('aria-labelledby', 'fcDrawerTitle');
        node.innerHTML = `<header><h2 id="fcDrawerTitle">${editing ? 'Editar cartão' : 'Novo cartão'}</h2><button type="button" class="qg-round" data-x aria-label="Fechar">${B.ph('x')}</button></header>
            ${label ? `<p class="fc-from">${esc(label)}</p>` : ''}
            ${editing ? '' : `<div class="fc-kinds" role="tablist" aria-label="Tipo de cartão">${TYPES.map(([id, name]) => `<button type="button" role="tab" class="qg-pill" data-type="${id}" aria-selected="${id === kind}">${name}</button>`).join('')}</div>`}
            <label>Baralho<select class="qg-input" data-deck>${deckOptions(target)}</select></label>
            <div class="fc-fields" data-fields></div>
            <div class="fc-preview" data-preview hidden></div>
            <p class="qg-muted qg-sm" data-tip></p>
            <button type="button" class="qg-btn" data-save></button><p class="fc-made qg-muted" role="status"></p>`;
        document.body.append(node);
        drawer = { node, cardId, made: 0, focus: document.activeElement, type: kind, image: null, rects: [], photo: '' };
        setType(kind, { front, back });
        node.addEventListener('click', event => {
            if (event.target.closest('[data-x]')) closeDrawer();
            if (event.target.closest('[data-save]')) saveDrawer();
            const tab = event.target.closest('[data-type]'); if (tab) setType(tab.dataset.type);
            const del = event.target.closest('[data-occ-del]'); if (del) { drawer.rects.splice(Number(del.dataset.occDel), 1); drawOcc(); }
            if (event.target.closest('[data-read]')) readPhoto();
        });
        node.addEventListener('input', event => { if (event.target.matches('[data-front], [data-back], [data-cloze]')) drawPreview(); if (event.target.matches('[data-occ-label]')) drawer.rects[Number(event.target.dataset.occLabel)].label = event.target.value; });
        node.addEventListener('change', event => { if (event.target.matches('[data-occ-file]')) pickOccImage(event.target.files[0]); if (event.target.matches('[data-photo]')) pickPhoto(event.target.files[0]); });
        node.addEventListener('keydown', event => {
            if (event.key === 'Escape') { event.stopPropagation(); closeDrawer(); return; }
            if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
            const front$ = node.querySelector('[data-front]'), back$ = node.querySelector('[data-back]');
            if (event.target.matches('[data-cloze], [data-why]')) { event.preventDefault(); saveDrawer(); }
            else if (event.target === front$ && back$) { event.preventDefault(); if (!back$.value.trim()) back$.focus(); else saveDrawer(); }
            else if (event.target === back$ || (event.target === front$ && drawer.type === 'tf')) { event.preventDefault(); saveDrawer(); }
        });
        requestAnimationFrame(() => { node.classList.add('open'); focusFirst(editing); });
    }
    function focusFirst(editing) {
        const node = drawer?.node; if (!node) return;
        const front$ = node.querySelector('[data-front]'), back$ = node.querySelector('[data-back]');
        (node.querySelector('[data-cloze]') || (!editing && front$?.value && back$ ? back$ : front$) || back$)?.focus();
    }
    function setType(type, preset = {}) {
        const d = drawer; if (!d) return;
        const editing = d.cardId ? findCard(d.cardId) : null;
        d.type = type; d.image = null; d.rects = []; d.photo = '';
        d.node.querySelectorAll('[data-type]').forEach(tab => tab.setAttribute('aria-selected', String(tab.dataset.type === type)));
        d.node.querySelector('[data-fields]').innerHTML = fieldsHtml(type, editing, preset);
        d.node.querySelector('[data-tip]').textContent = editing && type !== 'cloze' && type !== 'formula' ? 'Enter salva.' : TIPS[type];
        const save = d.node.querySelector('[data-save]');
        save.hidden = type === 'photo';
        save.textContent = editing ? 'Salvar' : type === 'occlusion' ? 'Criar os cartões da imagem' : type === 'cloze' ? 'Salvar lacunas e próximo' : 'Salvar e próximo';
        B.hydrate(d.node);
        drawPreview();
        if (preset !== undefined) requestAnimationFrame(() => focusFirst(editing));
    }
    function drawPreview() {
        const d = drawer; if (!d) return;
        const box$ = d.node.querySelector('[data-preview]'), cloze = d.node.querySelector('[data-cloze]');
        let html = '';
        if (cloze) {
            const made = core.clozeCards(cloze.value);
            html = made.length ? `<b>${plural(made.length, 'cartão', 'cartões')}:</b>${made.slice(0, 6).map(c => `<p>${rich(c.front)}</p>`).join('')}` : cloze.value.trim() ? '<p class="qg-muted">Nenhuma lacuna ainda. Use {{ }}.</p>' : '';
        } else {
            const f = d.node.querySelector('[data-front]')?.value || '', b = d.node.querySelector('[data-back]')?.value || '';
            if (core.hasMath(f) || core.hasMath(b)) html = `<b>Prévia</b><p>${rich(f)}</p><p>${rich(b)}</p>`;
        }
        box$.innerHTML = html; box$.hidden = !html;
    }
    /* Imagem com áreas: arrastar desenha um retângulo (coordenadas de 0 a 1). */
    async function pickOccImage(file) {
        const d = drawer; if (!d || !file) return;
        try {
            d.node.querySelector('.fc-made').textContent = 'Preparando a imagem…';
            d.image = await compress(file); d.rects = [];
            const stage = d.node.querySelector('[data-occ]');
            stage.querySelector('img').src = d.image.dataUrl; stage.hidden = false;
            const title = d.node.querySelector('[data-title]'); if (!title.value) title.value = String(file.name || '').replace(/\.[a-z0-9]+$/i, '').slice(0, 80);
            d.node.querySelector('.fc-made').textContent = 'Agora arraste sobre cada parte que quer esconder.';
            bindOcc(stage); drawOcc();
        } catch (error) { d.node.querySelector('.fc-made').textContent = error.message || 'Não deu para usar esta imagem.'; }
    }
    function bindOcc(stage) {
        let start = null, live = null;
        const at = event => { const r = stage.getBoundingClientRect(); return { x: Math.min(1, Math.max(0, (event.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (event.clientY - r.top) / r.height)) }; };
        stage.onpointerdown = event => { if (event.button > 0) return; event.preventDefault(); stage.setPointerCapture(event.pointerId); start = at(event); live = document.createElement('i'); live.className = 'fc-occ-r draft'; stage.querySelector('[data-occ-rects]').append(live); };
        stage.onpointermove = event => { if (!start) return; const p = at(event); Object.assign(live.style, { left: `${Math.min(p.x, start.x) * 100}%`, top: `${Math.min(p.y, start.y) * 100}%`, width: `${Math.abs(p.x - start.x) * 100}%`, height: `${Math.abs(p.y - start.y) * 100}%` }); };
        stage.onpointerup = stage.onpointercancel = event => {
            if (!start) return;
            const p = at(event), rect = { x: Math.min(p.x, start.x), y: Math.min(p.y, start.y), w: Math.abs(p.x - start.x), h: Math.abs(p.y - start.y), label: '' };
            start = null; live?.remove(); live = null;
            if (rect.w >= 0.01 && rect.h >= 0.01 && drawer.rects.length < 30) { drawer.rects.push(rect); drawOcc(true); }
        };
    }
    function drawOcc(focusLast = false) {
        const d = drawer; if (!d) return;
        d.node.querySelector('[data-occ-rects]').innerHTML = d.rects.map((r, i) => `<i class="fc-occ-r target" style="left:${r.x * 100}%;top:${r.y * 100}%;width:${r.w * 100}%;height:${r.h * 100}%">${i + 1}</i>`).join('');
        d.node.querySelector('[data-occ-list]').innerHTML = d.rects.map((r, i) => `<li><input class="qg-input" data-occ-label="${i}" maxlength="120" placeholder="Resposta da área ${i + 1}" value="${esc(r.label)}"><button type="button" class="qg-round" data-occ-del="${i}" aria-label="Apagar a área ${i + 1}">${B.ph('x')}</button></li>`).join('');
        B.hydrate(d.node);
        if (focusLast) d.node.querySelector(`[data-occ-label="${d.rects.length - 1}"]`)?.focus();
    }
    /* Foto ou escrita à mão: a IA lê e sugere cartões para aprovar. */
    async function pickPhoto(file) {
        const d = drawer; if (!d || !file) return;
        try {
            d.node.querySelector('.fc-made').textContent = 'Preparando a foto…';
            const img = await compress(file, 600 * 1024, 2000);
            d.photo = img.dataUrl;
            const fig = d.node.querySelector('[data-photo-prev]'); fig.querySelector('img').src = img.dataUrl; fig.hidden = false;
            d.node.querySelector('[data-read]').disabled = false;
            d.node.querySelector('.fc-made').textContent = '';
        } catch (error) { d.node.querySelector('.fc-made').textContent = error.message || 'Não deu para usar esta foto.'; }
    }
    function readPhoto() {
        const d = drawer; if (!d?.photo) return;
        const deckId = d.node.querySelector('[data-deck]').value, deck = core.decks(appData).find(item => item.id === deckId), photo = d.photo;
        if (!deck || deck.free) return showToast('Escolha o conteúdo do checklist para a IA saber o assunto.', true);
        const subject = subjectById(deck.subjectId);
        closeDrawer();
        suggest({ deckId, title: 'Cartões da foto', label: 'Foto do caderno (IA)', generate: async ({ type = 'misto', avoid = [] } = {}) => {
            await window.kingGeminiReady;
            if (!window.kingGemini?.generateFlashcards) throw new Error('A IA não está disponível agora. Entre na sua conta e tente de novo.');
            return window.kingGemini.generateFlashcards({ subject: subject?.subject || deck.subjectName, topic: deck.name, sourceType: 'image', images: [photo], sourceLabel: 'Foto do caderno', count: 8, level: 'enem', type, avoid });
        } });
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
        const node = d.node, deckId = node.querySelector('[data-deck]').value, value = sel => node.querySelector(sel)?.value || '';
        const editing = d.cardId ? findCard(d.cardId) : null;
        if (d.cardId && !editing) return showToast('Este cartão não existe mais.', true);
        const before = structuredClone(box()), now = Date.now();
        const done = (message, count = 1) => {
            // Editar um cartão da pasta "Para revisar" também é ficar com ele.
            const decided = editing && core.waiting(editing);
            if (decided) core.keepCards(appData, [editing.id], now);
            if (!persist(decided ? 'Cartão salvo. Ele saiu de Para revisar e entra no estudo.' : editing ? 'Cartão salvo.' : undefined)) { appData.flashcards = before; return false; }
            if (editing) { closeDrawer(); afterChange(); return true; }
            d.made += count;
            node.querySelectorAll('[data-front], [data-back], [data-cloze], [data-why]').forEach(input => { input.value = ''; });
            node.querySelectorAll('[name="fcTruth"]').forEach(input => { input.checked = false; });
            node.querySelector('.fc-made').textContent = message || `${plural(d.made, 'cartão criado', 'cartões criados')} agora.`;
            drawPreview(); focusFirst(null); afterChange();
            return true;
        };
        if (d.type === 'cloze') {
            const result = core.saveClozeGroup(appData, { deckId, raw: value('[data-cloze]'), group: editing?.cloze?.group || '', makeId: UI.uid, now, sourceLabel: editing?.sourceLabel || 'Criado por você' });
            if (!result.ok) return showToast('Ponha {{ }} em volta do que quer esconder.', true);
            return done(`${plural(result.created.length + result.updated, 'lacuna salva', 'lacunas salvas')}${result.archived ? ` · ${plural(result.archived, 'arquivada', 'arquivadas')}` : ''}.`, result.created.length);
        }
        if (d.type === 'occlusion' && !editing) {
            if (!d.image) return showToast('Escolha uma imagem primeiro.', true);
            const cards = core.occlusionCards({ imageId: 'pending', title: value('[data-title]'), rects: d.rects });
            if (!cards.length) return showToast('Arraste sobre a imagem para esconder pelo menos uma parte.', true);
            const image = d.image;
            return storeImage(image, value('[data-title]')).then(id => {
                if (drawer !== d) return;
                const group = UI.uid('occ');
                for (const card of core.occlusionCards({ imageId: id, title: value('[data-title]'), rects: d.rects })) core.addCard(appData, { deckId, ...card, group, makeId: UI.uid, now, sourceLabel: 'Imagem com áreas' });
                d.image = null; d.rects = [];
                if (done(`${plural(cards.length, 'cartão criado', 'cartões criados')} com a imagem.`, cards.length)) setType('occlusion');
            }).catch(error => showToast(error.message || 'Não deu para guardar a imagem.', true));
        }
        let candidate;
        if (d.type === 'tf') {
            const pick = node.querySelector('[name="fcTruth"]:checked');
            candidate = core.tfCard({ statement: value('[data-front]'), truth: pick ? pick.value === '1' : undefined, why: value('[data-why]') });
            if (!candidate) return showToast(pick ? 'Escreva a frase.' : 'Diga se a frase é verdadeira ou falsa.', true);
        } else if (d.type === 'occlusion') {
            const label = core.text(value('[data-back]'), 120);
            if (!label) return showToast('Escreva a resposta desta área.', true);
            const rects = editing.occlusion.rects.map((r, i) => i === editing.occlusion.target ? { ...r, label } : r);
            Object.assign(editing, { back: label, updatedAt: now });
            for (const card of box().cards) if (card.occlusion?.imageId === editing.occlusion.imageId) card.occlusion = { ...card.occlusion, rects };
            return done();
        } else {
            candidate = core.normalizeCandidate({ front: value('[data-front]'), back: value('[data-back]') });
            if (!candidate) return showToast('Escreva a frente e o verso (diferentes).', true);
        }
        if (editing) {
            const changed = core.key(editing.front) !== core.key(candidate.front) || core.key(editing.back) !== core.key(candidate.back);
            Object.assign(editing, candidate, { deckId, updatedAt: now });
            // Reescrever um cartão teimoso dá a ele um recomeço.
            const state = box().states[editing.id];
            if (changed && core.stubborn(state)) state.misses = 0;
            return done();
        }
        const result = core.addCard(appData, { deckId, ...candidate, makeId: UI.uid, now, sourceLabel: 'Criado por você' });
        if (!result.created) return showToast(result.reason === 'duplicate' ? 'Essa pergunta já existe neste baralho.' : 'Confira a frente e o verso.', true);
        done();
    }

    /* ---------- imagens: comprimidas (máx. 200 KB), no aparelho e na nuvem ---------- */
    let flashDb = null;
    const openDb = () => flashDb ||= new Promise((ok, fail) => { const r = indexedDB.open('king-flash', 1); r.onupgradeneeded = () => r.result.createObjectStore('img', { keyPath: 'id' }); r.onsuccess = () => ok(r.result); r.onerror = () => fail(r.error); }).catch(error => { flashDb = null; throw error; });
    async function localImage(id, value) {
        const db = await openDb(), store = db.transaction('img', value ? 'readwrite' : 'readonly').objectStore('img');
        return new Promise((ok, fail) => { const r = value ? store.put(value) : store.get(id); r.onsuccess = () => ok(value || r.result || null); r.onerror = () => fail(r.error); });
    }
    const imageCache = new Map();
    async function imageUrl(id) {
        if (imageCache.has(id)) return imageCache.get(id);
        let img = await localImage(id).catch(() => null);
        if (!img && window.kingCloud?.getReviewImage) {
            try { img = await window.kingCloud.getReviewImage(id); localImage(id, { id, dataUrl: img.dataUrl, width: img.width, height: img.height, type: img.type }).catch(() => {}); } catch { /* sem internet agora */ }
        }
        const url = img?.dataUrl || '';
        if (url) imageCache.set(id, url);
        return url;
    }
    async function compress(file, max = core.MAX_IMAGE, side = 1400) {
        if (!file || !/^image\//.test(file.type)) throw new Error('Escolha um arquivo de imagem.');
        const bmp = await createImageBitmap(file);
        let size = Math.min(side, Math.max(bmp.width, bmp.height)), quality = .82;
        for (let i = 0; i < 10; i++) {
            const scale = size / Math.max(bmp.width, bmp.height), canvas = document.createElement('canvas');
            canvas.width = Math.max(1, Math.round(bmp.width * scale)); canvas.height = Math.max(1, Math.round(bmp.height * scale));
            const g = canvas.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, canvas.width, canvas.height); g.drawImage(bmp, 0, 0, canvas.width, canvas.height);
            let url = canvas.toDataURL('image/webp', quality);
            if (!url.startsWith('data:image/webp')) url = canvas.toDataURL('image/jpeg', quality);
            if (core.imageBytes(url) <= max) return { dataUrl: url, width: canvas.width, height: canvas.height, type: url.slice(5, url.indexOf(';')) };
            if (quality > .55) quality -= .12; else size = Math.round(size * .8);
        }
        throw new Error('A imagem continua grande demais. Tente uma menor.');
    }
    async function storeImage(img, name = '') {
        const id = UI.uid('fcimg').slice(0, 60);
        await localImage(id, { id, ...img });
        imageCache.set(id, img.dataUrl);
        window.kingCloud?.saveReviewImage?.({ id, reviewId: 'flashcards', name: String(name || 'Imagem do flashcard').slice(0, 100), ...img }).catch(() => {});
        return id;
    }

    /* ---------- texto do cartão: fórmulas com KaTeX (carregado só quando precisa) ---------- */
    const KATEX = 'https://cdn.jsdelivr.net/npm/katex@0.16.22/dist/';
    let katexLoad = null;
    function loadKatex() {
        if (window.katex) return Promise.resolve();
        return katexLoad ||= new Promise((ok, fail) => {
            if (!document.querySelector('link[href*="katex.min.css"]')) { const css = document.createElement('link'); Object.assign(css, { rel: 'stylesheet', href: `${KATEX}katex.min.css`, integrity: 'sha384-5TcZemv2l/9On385z///+d7MSYlvIEw9FuZTIdZ14vJLqWphw7e7ZPuOiCHJcFCP', crossOrigin: 'anonymous' }); document.head.append(css); }
            const s = document.createElement('script');
            Object.assign(s, { src: `${KATEX}katex.min.js`, integrity: 'sha384-cMkvdD8LoxVzGF/RPUKAcvmm49FQ0oxwDF3BGKtDXcEc+T1b2N+teh/OJfpU0jr6', crossOrigin: 'anonymous', onload: ok, onerror: fail });
            document.head.append(s);
        }).catch(error => { katexLoad = null; throw error; });
    }
    function rich(value, mark = '') {
        let waiting = false;
        const html = core.splitMath(value).map(part => {
            if (!part.tex) { const safe = esc(part.text), m = mark && esc(mark); return m && safe.includes(m) ? safe.replace(m, `<mark>${m}</mark>`) : safe; }
            if (window.katex) { try { return window.katex.renderToString(part.tex, { displayMode: part.display, throwOnError: false, output: 'html' }); } catch { /* mostra o texto */ } }
            waiting = true;
            return `<code class="fc-tex">${esc(part.tex)}</code>`;
        }).join('');
        if (waiting && !window.katex) loadKatex().then(() => { if (run) draw(); if (drawer) drawPreview(); }).catch(() => {});
        return html;
    }
    /* Corpo de cada lado do cartão, conforme o tipo. */
    function occlusionHtml(card, side) {
        const o = card.occlusion, url = imageCache.get(o.imageId);
        if (!url) imageUrl(o.imageId).then(found => { if (found && run) draw(); });
        return `<div class="fc-occ">${url ? `<img src="${url}" alt="">` : '<span class="fc-occ-wait">Carregando a imagem…</span>'}${o.rects.map((rect, i) => {
            const target = i === o.target, cls = target ? (side === 'back' ? 'show' : 'target') : 'other';
            return `<i class="fc-occ-r ${cls}" style="left:${rect.x * 100}%;top:${rect.y * 100}%;width:${rect.w * 100}%;height:${rect.h * 100}%">${target && side !== 'back' ? '?' : ''}</i>`;
        }).join('')}</div>`;
    }
    function faceBody(card, side) {
        const type = core.typeOf(card);
        if (type === 'occlusion') return `${occlusionHtml(card, side)}<p class="fc-cap">${side === 'back' ? rich(card.back) : 'O que está na área marcada?'}</p>`;
        if (type === 'tf' && side === 'front') return `<p>${rich(card.front)}</p><span class="fc-tfask">Verdadeiro ou falso?</span>`;
        if (type === 'tf') {
            const pick = run?.tfPick?.id === card.id ? run.tfPick.value : null, ok = pick === null ? null : pick === card.tf;
            return `${ok === null ? '' : `<span class="fc-verdict ${ok ? 'ok' : 'bad'}">${B.ph(ok ? 'check-circle' : 'x')} ${ok ? 'Você acertou' : 'Você errou'}</span>`}<p>${rich(card.back)}</p>`;
        }
        if (type === 'cloze' && side === 'back') return `<p>${rich(card.back, card.cloze?.answer)}</p>`;
        return `<p>${rich(side === 'back' ? card.back : card.front)}</p>`;
    }
    function afterChange() {
        if (isOpen()) render();
        if (manageState) drawManage();
        if (inboxNode) drawInbox();
        if (run) draw();
        updateDashboard();
    }

    /* ---------- pasta "Para revisar": cartões que nasceram sozinhos dos destaques ---------- */
    let inboxNode = null;
    function inboxHtml() {
        const n = core.inbox(appData).length;
        return n ? `<button type="button" class="fc-inbox" data-fc="inbox">${B.ph('folder')}<span><b>Para revisar</b><small>${plural(n, 'cartão feito', 'cartões feitos')} sozinho${n === 1 ? '' : 's'} a partir de destaques. Fora da Sessão do dia até você decidir.</small></span><b class="qg-n">${n}</b>${B.ph('caret-right')}</button>` : '';
    }
    function drawInbox() {
        const list = core.inbox(appData), decks = core.decks(appData);
        inboxNode.querySelector('[data-rows]').innerHTML = list.length ? `${list.map(card => `<article class="fc-row fc-wait" data-card="${esc(card.id)}"><div><small class="qg-muted">${esc(DECK_LABEL(decks.find(deck => deck.id === card.deckId) || decks.at(-1)))}</small><b>${rich(card.front)}</b><div class="fc-wait-back"><small class="qg-muted">Resposta</small> ${rich(card.back)}</div></div><div class="fc-wait-acts"><button type="button" class="qg-btn light" data-in="keep">${B.ph('check')} Manter</button><button type="button" class="qg-btn light" data-in="edit">${B.ph('pencil-simple')} Editar</button><button type="button" class="qg-btn light" data-in="archive">${B.ph('folder')} Arquivar</button></div></article>`).join('')}` : `<div class="fc-blank">${B.ph('check-circle')}<p>Pasta vazia. Você já decidiu todos.</p></div>`;
        const all = inboxNode.querySelector('[data-in="archive-all"]');
        all.hidden = list.length < 2; all.textContent = `Arquivar os ${list.length}`;
        B.hydrate(inboxNode);
    }
    function openInbox() {
        const node = UI.modal('fcInbox', 'Para revisar', '<p class="qg-muted fc-inbox-tip">Estes cartões nasceram sozinhos dos seus destaques. Mantenha os bons, edite os confusos e arquive o resto. Arquivar não apaga: ficam em Gerenciar › Arquivados.</p><div class="fc-rows" data-rows></div>', '<button type="button" class="qs-link" data-in="archive-all"></button><button type="button" class="qg-btn" data-close>Fechar</button>', true);
        inboxNode = node;
        node.addEventListener('king-close', () => { inboxNode = null; if (isOpen()) render(); refreshOthers(); });
        node.addEventListener('click', event => {
            const button = event.target.closest('[data-in]'); if (!button) return;
            const action = button.dataset.in, id = button.closest('[data-card]')?.dataset.card;
            if (action === 'keep') keep(id);
            if (action === 'edit') openDrawer({ cardId: id });
            if (action === 'archive') archive([id], true);
            if (action === 'archive-all') archive(core.inbox(appData).map(card => card.id), true);
        });
        drawInbox();
    }
    function keep(id) {
        const before = structuredClone(box());
        if (!core.keepCards(appData, [id])) return;
        if (!persist()) { appData.flashcards = before; return; }
        mostrarDesfazer('Cartão mantido. Ele entra no estudo.', () => { appData.flashcards = before; persist(); afterChange(); });
        afterChange();
    }

    /* ---------- Gerenciar: lista, busca, mover e excluir ---------- */
    let manageState = null;
    function manage({ deckId = '', stubbornOnly = false } = {}) {
        const all = core.decks(appData), deck = all.find(item => item.id === deckId);
        const global = !deck && !stubbornOnly;
        const node = UI.modal('fcManage', stubbornOnly ? 'Cartões teimosos' : deck ? DECK_LABEL(deck) : 'Gerenciar cartões', `<div class="fc-manage">
            <div class="fc-tools"><label class="fc-search">${B.ph('magnifying-glass')}<input class="qg-input" type="search" data-q placeholder="Buscar na frente ou no verso" aria-label="Buscar cartões"></label><label class="fc-archtoggle"><input type="checkbox" data-arch> Arquivados</label>
            ${stubbornOnly ? '' : `<button type="button" class="qg-btn light" data-m="add">${B.ph('plus')} Cartão</button>${deck && !deck.free ? `<button type="button" class="qg-btn light" data-m="ai">${B.ph('sparkle')} Criar com IA</button>` : ''}`}</div>
            <div class="fc-bulk" hidden><b data-count></b><select class="qg-input" data-move aria-label="Mover para">${`<option value="">Mover para…</option>${deckOptions('')}`}</select><button type="button" class="qg-btn light" data-m="move">Mover</button><button type="button" class="qg-btn light" data-m="archive" data-arch-btn>Arquivar</button><button type="button" class="qg-btn light fc-danger" data-m="delete">${B.ph('trash')} Excluir</button></div>
            <div class="fc-rows" data-rows></div></div>`, '<button type="button" class="qg-btn" data-close>Fechar</button>', true);
        manageState = { node, deckId, stubbornOnly, global, archived: false, selected: new Set() };
        node.addEventListener('king-close', () => { manageState = null; if (isOpen()) render(); });
        node.querySelector('[data-q]').addEventListener('input', drawManage);
        node.querySelector('[data-arch]').addEventListener('change', event => { manageState.archived = event.target.checked; manageState.selected.clear(); node.querySelector('[data-arch-btn]').textContent = event.target.checked ? 'Desarquivar' : 'Arquivar'; drawManage(); });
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
            if (action === 'archive') archive([...manageState.selected], !manageState.archived);
        });
        drawManage();
    }
    function cardsFor(state) {
        const list = core.decks(appData), query = core.key(state.node.querySelector('[data-q]').value);
        return box().cards.filter(card => {
            if (state.archived !== !!card.archived) return false;
            const deck = card.archived ? list.find(item => item.id === card.deckId) || list.at(-1) : core.deckOf(appData, card, list);
            if (!deck) return false;
            if (state.stubbornOnly ? !core.stubborn(box().states[card.id]) : !state.global && deck.id !== state.deckId) return false;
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
        state.node.querySelector('[data-rows]').innerHTML = cards.length ? `<label class="fc-all"><input type="checkbox" data-all> Selecionar todos (${cards.length})</label>${cards.map(card => `<div class="fc-row" data-card="${esc(card.id)}"><input type="checkbox" data-pick="${esc(card.id)}" aria-label="Selecionar cartão"${state.selected.has(card.id) ? ' checked' : ''}><div><b>${esc(card.front)}</b><p>${esc(card.back)}</p><small class="qg-muted">${state.global || state.archived ? `${esc(DECK_LABEL(deckOfCard(card) || core.decks(appData).find(item => item.id === card.deckId) || core.decks(appData).at(-1)))} · ` : ''}${card.archived ? 'Arquivado' : esc(status(card))}${card.fromError ? ' · veio do erro' : card.sourceLabel && card.sourceLabel !== 'Criado por você' ? ` · ${esc(card.sourceLabel)}` : ''}${card.oldDeck ? ` · antes em “${esc(card.oldDeck)}”` : ''}</small></div><div class="fc-row-actions"><button type="button" class="qs-link" data-m="edit">Editar</button><button type="button" class="qs-link fc-danger" data-m="remove">Excluir</button></div></div>`).join('')}` : '<p class="qg-muted">Nenhum cartão aqui.</p>';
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
    function archive(ids, flag) {
        if (!ids.length) return;
        const before = structuredClone(box()), n = core.archiveCards(appData, ids, flag);
        if (!n) return;
        if (!persist()) { appData.flashcards = before; return; }
        mostrarDesfazer(flag ? `${plural(n, 'cartão arquivado', 'cartões arquivados')}. Ficam guardados em Gerenciar › Arquivados.` : `${plural(n, 'cartão voltou', 'cartões voltaram')} para a revisão.`, () => { appData.flashcards = before; persist(); afterChange(); });
        manageState?.selected.clear(); afterChange();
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
    /* Tipos que a IA sabe criar. Imagem e Foto abrem o painel de criação (a área escondida é marcada à mão). */
    const AI_TYPES = [['misto', 'Misto'], ['pergunta', 'Pergunta'], ['lacuna', 'Lacuna'], ['formula', 'Fórmula'], ['vf', 'V ou F']];
    const AI_TIPS = { misto: 'A IA mistura os tipos.', pergunta: 'Pergunta curta na frente, resposta no verso.', lacuna: 'Frase com a palavra-chave escondida entre {{ }}.', formula: 'Fórmula no verso, escrita com $ $.', vf: 'Afirmação na frente; o verso começa com Verdadeiro ou Falso.' };
    async function suggest({ deckId, choices = [], title = 'Criar cartões deste estudo', generate = null, notebook = '', label = 'Sugestão da IA', type = 'misto' }) {
        if (!migrated()) return;
        const all = core.decks(appData);
        let deck = all.find(item => item.id === deckId);
        if (!deck || deck.free) return showToast('Escolha um conteúdo para a IA sugerir cartões.', true);
        const node = UI.modal('fcSuggest', title, `<div class="fc-suggest">${choices.length > 1 ? `<label>Conteúdo<select class="qg-input" data-topic>${choices.map(id => all.find(item => item.id === id)).filter(Boolean).map(item => `<option value="${esc(item.id)}"${item.id === deck.id ? ' selected' : ''}>${esc(DECK_LABEL(item))}</option>`).join('')}</select></label>` : `<p class="fc-from">${esc(DECK_LABEL(deck))}</p>`}<div class="fc-kinds" role="tablist" aria-label="Tipo de cartão">${[...AI_TYPES, ...(generate ? [] : [['occlusion', 'Imagem'], ['photo', 'Foto (IA)']])].map(([id, name]) => `<button type="button" role="tab" class="qg-pill" data-kind="${id}" aria-selected="${id === type}">${name}</button>`).join('')}</div><p class="qg-muted fc-kind-tip" data-kind-tip></p><p class="qg-muted" data-status role="status"></p><div class="fc-cands" data-list></div></div>`,
            '<button type="button" class="qg-btn light" data-close>Fechar</button><button type="button" class="qg-btn" data-all disabled>Aceitar todos</button>', true);
        let list = [], ticket = 0, kind = AI_TYPES.some(([id]) => id === type) ? type : 'misto';
        const statusLine = text => { node.querySelector('[data-status]').textContent = text; };
        const draw = () => {
            node.querySelector('[data-list]').innerHTML = list.map((item, i) => `<div class="fc-cand ${item.state}" data-i="${i}">${item.state === 'saved' ? `<p><b>${esc(item.front)}</b><span>${esc(item.back)}</span></p><span class="fc-ok">${B.ph('check')} Salvo</span>` : item.state === 'gone' ? '' : `<label>${kind === 'lacuna' ? 'Frase com {{lacuna}}' : kind === 'vf' ? 'Afirmação' : 'Frente'}<input class="qg-input" data-f value="${esc(item.front)}" maxlength="400"></label><label>${kind === 'vf' ? 'Verdadeiro ou Falso — porquê' : 'Verso'}<textarea class="qg-input" data-b rows="2" maxlength="800">${esc(item.back)}</textarea></label><div class="qg-row"><button type="button" class="qg-btn light" data-c="drop" aria-label="Descartar">${B.ph('x')} Descartar</button><button type="button" class="qg-btn" data-c="keep">${B.ph('check')} Aceitar</button></div>`}</div>`).join('');
            node.querySelector('[data-all]').disabled = !list.some(item => item.state === 'open');
            B.hydrate(node);
        };
        const read = i => { const row = node.querySelector(`[data-i="${i}"]`); if (row?.querySelector('[data-f]')) { list[i].front = row.querySelector('[data-f]').value; list[i].back = row.querySelector('[data-b]').value; } };
        const keep = indexes => {
            const before = structuredClone(box());
            let saved = 0;
            for (const i of indexes) { read(i); const result = core.addTyped(appData, { deckId: deck.id, front: list[i].front, back: list[i].back, kind, makeId: UI.uid, sourceLabel: label, ...(notebook ? { notebook } : {}) }); if (result.created) { list[i].state = 'saved'; saved++; } else if (result.reason === 'duplicate') list[i].state = 'gone'; }
            if (saved && !persist()) { appData.flashcards = before; list.forEach(item => { if (item.state === 'saved') item.state = 'open'; }); }
            draw(); afterChange();
            if (!list.some(item => item.state === 'open')) statusLine(`${plural(list.filter(item => item.state === 'saved').length, 'cartão salvo', 'cartões salvos')} em ${deck.name}.`);
        };
        node.addEventListener('click', event => {
            const button = event.target.closest('[data-c]'), i = Number(button?.closest('[data-i]')?.dataset.i);
            if (button?.dataset.c === 'keep') keep([i]);
            if (button?.dataset.c === 'drop') { list[i].state = 'gone'; draw(); }
            const chip = event.target.closest('[data-kind]');
            if (chip) {
                if (chip.dataset.kind === 'occlusion' || chip.dataset.kind === 'photo') { node.close(); return openDrawer({ deckId: deck.id, type: chip.dataset.kind }); }
                if (chip.dataset.kind !== kind) { kind = chip.dataset.kind; showKind(); load(); }
            }
            if (event.target.closest('[data-all]')) keep(list.map((item, index) => item.state === 'open' ? index : -1).filter(index => index >= 0));
        });
        const showKind = () => {
            node.querySelectorAll('[data-kind]').forEach(chip => chip.setAttribute('aria-selected', String(chip.dataset.kind === kind)));
            node.querySelector('[data-kind-tip]').textContent = AI_TIPS[kind] || '';
        };
        showKind();
        const load = async () => {
            const mine = ++ticket, subject = subjectById(deck.subjectId), topic = topicOf(deck);
            list = []; draw();
            if (!subject || !topic) return statusLine('Este conteúdo não existe mais.');
            statusLine(generate ? 'A IA está lendo só o seu caderno…' : 'A IA está sugerindo cartões curtos…');
            try {
                await window.kingGeminiReady;
                if (!window.kingGemini?.generateFlashcards) throw new Error('A IA não está disponível agora. Você pode criar cartões à mão.');
                // A IA recebe os cartões que você já tem neste conteúdo, para não repetir.
                const mineCards = box().cards.filter(card => card.deckId === deck.id), avoid = core.avoidList(mineCards);
                const result = generate ? await generate({ type: kind, avoid }) : await window.kingGemini.generateFlashcards({ subject: subject.subject, topic: topic.nome, ...sourceFor(subject, topic), count: 8, level: 'enem', type: kind, avoid });
                if (mine !== ticket) return;
                list = core.validateCandidates(result, mineCards, generate ? 10 : 8).map(item => ({ ...item, state: 'open' }));
                statusLine(list.length ? 'Aceite, edite ou descarte cada um. Nada é salvo sem você aceitar. Cartões iguais ou parecidos com os que você já tem ficam de fora.' : 'A IA não trouxe cartões novos (diferentes dos que você já tem) para este conteúdo.');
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
    /* ---------- modo áudio: lê o cartão em pt-BR; "mãos livres" vira sozinho (5 s) e não dá nota ---------- */
    const ptVoice = () => { const all = window.speechSynthesis?.getVoices?.() || []; return all.find(v => /^pt[-_]br/i.test(v.lang)) || all.find(v => /^pt/i.test(v.lang)) || null; };
    try { window.speechSynthesis?.addEventListener?.('voiceschanged', ptVoice); } catch { /* sem voz */ }
    function say(text, done) {
        const synth = window.speechSynthesis;
        let called = false;
        const once = () => { if (called) return; called = true; clearTimeout(guard); done?.(); };
        // Alguns aparelhos não avisam o fim da fala: um tempo-limite garante que a revisão continue.
        const guard = setTimeout(once, Math.max(2500, String(text).split(/\s+/).length * 520) + 2500);
        if (!synth || !window.SpeechSynthesisUtterance || !text) return once();
        synth.cancel();
        const u = new SpeechSynthesisUtterance(text);
        u.lang = 'pt-BR'; const voice = ptVoice(); if (voice) u.voice = voice;
        u.rate = 1; u.onend = once; u.onerror = once;
        synth.speak(u);
    }
    function sideText(card, back) {
        if (back) return core.speakable(card.back);
        return core.speakable(card.front) + (core.typeOf(card) === 'tf' ? '. Verdadeiro ou falso?' : '');
    }
    function stopAudio(r = run) {
        if (!r) return;
        clearTimeout(r.audioTimer); r.audioTimer = 0; r.spoken = '';
        try { window.speechSynthesis?.cancel(); } catch { /* nada */ }
    }
    function speakStep() {
        const r = run; if (!r?.audio || r.paused || r.index >= r.ids.length) return;
        const card = findCard(r.ids[r.index]); if (!card) return;
        const step = `${r.index}:${r.flipped}`;
        if (r.spoken === step) return;
        r.spoken = step;
        say(sideText(card, r.flipped), () => {
            if (run !== r || r.paused || r.spoken !== step || r.audio !== 'free') return;
            r.audioTimer = setTimeout(() => {
                if (run !== r || r.paused || r.spoken !== step) return;
                if (!r.flipped) flip();
                else { r.results.push({ id: card.id, rating: 'listen' }); r.index++; r.flipped = false; draw(); }
            }, r.flipped ? 1500 : 5000);
        });
    }
    function audio({ handsFree = false } = {}) {
        if (!migrated()) return;
        if (!window.speechSynthesis) return showToast('Este navegador não consegue ler em voz alta.', true);
        const ids = core.queue(appData).items.map(row => row.card).filter(core.audible).map(card => card.id);
        if (!ids.length) return showToast('Nenhum cartão para ouvir agora (cartões de imagem ficam de fora).');
        study({ ids, title: handsFree ? 'Áudio · mãos livres' : 'Áudio', audio: handsFree ? 'free' : 'graded' });
    }
    const audioBar = r => r.audio === 'free'
        ? `<button type="button" class="qg-btn light" data-fc="audio-pause">${B.ph(r.paused ? 'play' : 'pause')} ${r.paused ? 'Continuar' : 'Pausar'}</button><button type="button" class="qg-btn light" data-fc="audio-repeat">${B.ph('arrows-clockwise')} Repetir</button>`
        : '';

    /* ---------- Desafio relâmpago: 60 s, só cartões já vistos, V/F e lacunas curtas. Não mexe no FSRS. ---------- */
    let game = null;
    function challenge({ subjectId = '' } = {}) {
        if (!migrated()) return;
        closeGame();
        const node = document.createElement('div');
        node.className = 'qs-screen fc-screen fc-game'; node.setAttribute('role', 'dialog'); node.setAttribute('aria-modal', 'true'); node.setAttribute('aria-label', 'Desafio relâmpago');
        document.body.append(node);
        document.documentElement.classList.add('tr-open');
        game = { node, subjectId: String(subjectId || ''), focus: document.activeElement, phase: 'start', items: [], i: 0, right: 0, wrong: 0, endAt: 0, timer: 0, lock: false };
        node.addEventListener('click', onGameClick);
        document.addEventListener('keydown', onGameKey);
        drawGame();
    }
    function closeGame() {
        if (!game) return;
        clearTimeout(game.timer);
        document.removeEventListener('keydown', onGameKey);
        game.node.remove();
        const focus = game.focus; game = null;
        if (!run) document.documentElement.classList.remove('tr-open');
        focus?.focus?.();
        if (isOpen()) render();
    }
    function gameSubjects() {
        const rows = core.challengeItems(appData);
        return appData.cycleItems.map(subject => ({ subject, n: rows.filter(item => String(item.subjectId) === String(subject.id)).length })).filter(row => row.n);
    }
    function drawGame() {
        const g = game; if (!g) return;
        const head = `<header class="qs-top fc-top"><button type="button" class="qg-round" data-g="quit" aria-label="Sair">${B.ph('x')}</button>`;
        if (g.phase === 'start') {
            const all = core.challengeItems(appData), subs = gameSubjects(), pool = g.subjectId ? all.filter(item => String(item.subjectId) === g.subjectId) : all;
            g.node.innerHTML = `${head}<b class="fc-game-title">${B.ph('lightning')} Desafio relâmpago</b><span></span></header>
                <div class="fc-end fc-game-start"><h1>60 segundos</h1><p class="qg-muted">Responda o máximo que conseguir: verdadeiro ou falso e lacunas curtas, só de cartões que você já revisou. Não muda a agenda dos seus cartões.</p>
                <div class="fc-kinds" role="radiogroup" aria-label="Matéria"><button type="button" class="qg-pill" data-g="pick" data-s="" aria-pressed="${!g.subjectId}">Todas (${all.length})</button>${subs.map(row => `<button type="button" class="qg-pill" data-g="pick" data-s="${esc(row.subject.id)}" aria-pressed="${g.subjectId === String(row.subject.id)}">${esc(row.subject.subject)} (${row.n})</button>`).join('')}</div>
                <p class="fc-record">${B.ph('trophy')} Recorde ${g.subjectId ? 'nesta matéria' : 'geral'}: <b class="qg-n">${core.challengeBest(appData, g.subjectId)}</b></p>
                ${pool.length >= 3 ? `<button type="button" class="qg-btn fc-big" data-g="go">${B.ph('play')} Começar</button>` : `<p class="fc-warn">Faltam cartões: são precisos pelo menos 3 já revisados de V ou F ou lacunas curtas${g.subjectId ? ' nesta matéria' : ''}. Revise alguns e volte.</p>`}</div>`;
        } else if (g.phase === 'play') {
            const item = g.items[g.i % g.items.length], card = findCard(item.cardId), deck = card && deckOfCard(card), subject = subjectById(deck?.subjectId);
            g.node.innerHTML = `${head}<div class="fc-bar fc-clock" aria-hidden="true"><i data-clock></i></div><b class="qg-n" aria-live="polite">${g.right} ${B.ph('check')}</b></header>
                <div class="fc-stage" ${colorOf(subject)}><div class="fc-qcard" data-q><small>${esc(subject?.subject || 'Baralho livre')}</small><p>${rich(item.prompt)}</p></div></div>
                <footer class="qs-foot fc-foot fc-answers">${item.kind === 'tf'
                    ? `<button type="button" class="qg-btn fc-no" data-g="tf" data-v="0">Falso <kbd>F</kbd></button><button type="button" class="qg-btn fc-yes" data-g="tf" data-v="1">Verdadeiro <kbd>V</kbd></button>`
                    : item.options.map((option, i) => `<button type="button" class="qg-btn light" data-g="opt" data-v="${esc(option)}">${rich(option)} <kbd>${i + 1}</kbd></button>`).join('')}</footer>`;
            const clock = g.node.querySelector('[data-clock]'), left = Math.max(0, g.endAt - Date.now());
            clock.style.transform = `scaleX(${left / (core.CHALLENGE_SECONDS * 1000)})`;
            if (!reduced()) { void clock.offsetWidth; clock.style.transition = `transform ${left}ms linear`; clock.style.transform = 'scaleX(0)'; }
        } else {
            const r = g.result;
            g.node.innerHTML = `${head}<span></span><span></span></header>
                <div class="fc-end"><h1>${r.record ? 'Novo recorde!' : 'Tempo!'}</h1>
                <div class="fc-facts"><div>${B.ph('check-circle')}<b class="qg-n">${g.right}</b><span>acertos</span></div><div>${B.ph('x-circle')}<b class="qg-n">${g.wrong}</b><span>erros</span></div><div>${B.ph('trophy')}<b class="qg-n">${r.best}</b><span>recorde</span></div></div>
                <p class="fc-xp">+${r.xp} XP · conta para o Foguinho</p>
                <div class="qg-row fc-end-actions"><button type="button" class="qg-btn light" data-g="again">${B.ph('arrows-clockwise')} Jogar de novo</button><button type="button" class="qg-btn" data-g="quit">Concluir</button></div></div>`;
            if (r.record && g.right) B.celebrate?.();
        }
        B.hydrate(g.node);
    }
    function startGame() {
        const g = game; if (!g) return;
        const all = core.challengeItems(appData);
        g.items = g.subjectId ? all.filter(item => String(item.subjectId) === g.subjectId) : all;
        if (g.items.length < 3) return drawGame();
        Object.assign(g, { phase: 'play', i: 0, right: 0, wrong: 0, endAt: Date.now() + core.CHALLENGE_SECONDS * 1000, lock: false });
        clearTimeout(g.timer); g.timer = setTimeout(endGame, core.CHALLENGE_SECONDS * 1000);
        drawGame();
    }
    function answerGame(ok) {
        const g = game; if (!g || g.phase !== 'play' || g.lock) return;
        g.lock = true;
        if (ok) g.right++; else g.wrong++;
        g.node.querySelector('[data-q]')?.classList.add(ok ? 'ok' : 'bad');
        setTimeout(() => { if (game !== g || g.phase !== 'play') return; g.i++; if (g.i % g.items.length === 0) g.items = core.challengeItems(appData).filter(item => !g.subjectId || String(item.subjectId) === g.subjectId); g.lock = false; drawGame(); }, reduced() ? 120 : 320);
    }
    function endGame() {
        const g = game; if (!g || g.phase !== 'play') return;
        const before = structuredClone(box());
        g.result = core.saveChallenge(appData, { subjectId: g.subjectId, right: g.right, wrong: g.wrong });
        if (!persist()) { appData.flashcards = before; g.result = { record: false, best: core.challengeBest(appData, g.subjectId), xp: 0 }; }
        g.phase = 'end';
        drawGame();
        refreshOthers();
        try { window.atualizarIndicadoresNavegacao?.(); window.KingProgress?.refresh?.(); } catch { /* indicadores voltam depois */ }
    }
    function onGameClick(event) {
        const b = event.target.closest('[data-g]'), g = game; if (!b || !g) return;
        const a = b.dataset.g, item = g.items[g.i % (g.items.length || 1)];
        if (a === 'quit') { if (g.phase === 'play' && !confirm('Sair do desafio? Esta rodada não vai contar.')) return; closeGame(); }
        if (a === 'pick') { g.subjectId = b.dataset.s; drawGame(); }
        if (a === 'go' || a === 'again') startGame();
        if (a === 'tf') answerGame((b.dataset.v === '1') === item.truth);
        if (a === 'opt') answerGame(core.key(b.dataset.v) === core.key(item.answer));
    }
    function onGameKey(event) {
        const g = game; if (!g) return;
        if (event.key === 'Escape') { event.preventDefault(); g.phase === 'play' ? onGameClick({ target: g.node.querySelector('[data-g="quit"]') }) : closeGame(); return; }
        if (g.phase !== 'play') return;
        const item = g.items[g.i % g.items.length];
        if (item.kind === 'tf' && /^[vf]$/i.test(event.key)) { event.preventDefault(); answerGame((event.key.toLowerCase() === 'v') === item.truth); }
        if (item.kind === 'cloze' && /^[1-3]$/.test(event.key)) { event.preventDefault(); answerGame(core.key(item.options[Number(event.key) - 1]) === core.key(item.answer)); }
    }
    function study({ deckIds = null, ids = null, title = 'Flashcards', audio = '' } = {}) {
        if (!migrated()) return showToast('Os flashcards ainda estão sendo preparados.', true);
        const list = ids || core.queue(appData, { deckIds }).items.map(row => row.card.id);
        if (!list.length) return showToast('Nenhum cartão para agora.');
        close();
        const node = document.createElement('div');
        node.className = 'qs-screen fc-screen'; node.setAttribute('role', 'dialog'); node.setAttribute('aria-modal', 'true'); node.setAttribute('aria-label', title);
        document.body.append(node);
        document.documentElement.classList.add('tr-open');
        run = { node, ids: [...list], index: 0, title, startedAt: Date.now(), focus: document.activeElement, history: [], results: [], missed: new Map(), flipped: false, writing: false, ink: '', busy: false, audio, paused: false, spoken: '', audioTimer: 0 };
        node.addEventListener('click', onClick);
        document.addEventListener('keydown', onKey);
        draw();
    }
    function close() {
        if (!run) return;
        stopAudio(run);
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
                    <div class="fc-face fc-front"><small>${esc(deck.free ? 'Baralho livre' : `${deck.subjectName} · ${deck.name}`)}${core.isNew(state) ? ' · novo' : ''}</small>${stubborn ? `<span class="fc-stub">${B.ph('warning')} Teimoso · errou ${state.misses} vezes</span>` : ''}${faceBody(card, 'front')}</div>
                    <div class="fc-face fc-back"><small>Resposta</small><div class="fc-answer${r.ink ? ' with-ink' : ''}">${faceBody(card, 'back')}${r.ink ? `<figure><img src="${r.ink}" alt="O que você escreveu"><figcaption>Sua resposta</figcaption></figure>` : ''}</div></div>
                    <i class="fc-tint ok" aria-hidden="true"></i><i class="fc-tint bad" aria-hidden="true"></i>
                </div></div>
                ${r.flipped && !stubborn && deck.topicId && window.KingCadernos ? `<button type="button" class="qs-link fc-opencad" data-fc="caderno">${B.ph('books')} Abrir no caderno</button>` : ''}
                ${stubborn ? `<div class="fc-stubacts"><button type="button" class="qs-link fc-rewrite" data-fc="rewrite">${B.ph('pencil-simple')} Reescrever este cartão</button>${deck.topicId && window.KingCadernos ? `<button type="button" class="qs-link" data-fc="caderno">${B.ph('books')} Abrir o caderno do assunto</button>` : ''}</div>` : ''}
                ${r.writing && !r.flipped ? `<div class="fc-ink"><canvas data-ink aria-label="Área para escrever a resposta com a caneta ou o dedo"></canvas><button type="button" class="qs-link" data-fc="ink-clear">Apagar</button></div>` : ''}
            </div>
            <footer class="qs-foot fc-foot">${r.audio === 'free' ? audioBar(r) : r.flipped
                ? `<button type="button" class="qg-btn fc-no" data-fc="again">Errei <kbd>1</kbd></button><button type="button" class="qg-btn fc-yes" data-hold>Acertei <kbd>2</kbd><small>segure para Fácil</small><i aria-hidden="true"></i></button>`
                : core.typeOf(card) === 'tf' ? `<button type="button" class="qg-btn fc-no" data-fc="tf-no">Falso <kbd>F</kbd></button><button type="button" class="qg-btn fc-yes" data-fc="tf-yes">Verdadeiro <kbd>V</kbd></button>` : `${r.writing ? '' : `<button type="button" class="qg-btn light" data-fc="write">${B.ph('pencil-line')} Responder escrevendo</button>`}<button type="button" class="qg-btn" data-fc="flip">Virar <kbd>espaço</kbd></button>`}</footer>`;
        B.hydrate(r.node);
        bindDrag(); bindHold(); if (r.writing && !r.flipped) bindInk();
        if (r.audio) speakStep();
        r.node.querySelector('[data-card-face]')?.focus({ preventScroll: true });
    }
    /* V ou F: a escolha vira o cartão e mostra se acertou; a nota continua sua (Errei/Acertei). */
    function answerTf(value) {
        const r = run; if (!r || r.flipped) return;
        r.tfPick = { id: r.ids[r.index], value };
        flip();
        requestAnimationFrame(() => r.node.querySelector(value === findCard(r.ids[r.index])?.tf ? '[data-hold]' : '[data-fc="again"]')?.classList.add('fc-suggest'));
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
        const r = run, seconds = Math.round((Date.now() - r.startedAt) / 1000), graded = r.results.filter(item => item.rating !== 'listen'), right = graded.filter(item => item.rating !== 'again').length, total = graded.length, listened = r.results.length - total;
        stopAudio(r);
        const worst = [...r.missed].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, n]) => ({ card: findCard(id), n })).filter(item => item.card);
        r.node.innerHTML = `<header class="qs-top fc-top"><button type="button" class="qg-round" data-fc="quit" aria-label="Fechar">${B.ph('x')}</button><div class="fc-bar" aria-hidden="true"><i style="transform:scaleX(1)"></i></div></header>
            <div class="fc-end"><h1>${listened && !total ? `${plural(listened, 'cartão ouvido', 'cartões ouvidos')}` : total ? 'Sessão feita' : 'Nada revisado desta vez'}</h1>${listened && !total ? '<p class="qg-muted">No modo mãos livres nada muda na agenda dos cartões.</p>' : ''}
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
        if (action === 'audio-pause') { r.paused = !r.paused; if (r.paused) stopAudio(r); else r.spoken = ''; draw(); }
        if (action === 'audio-repeat') { stopAudio(r); r.paused = false; draw(); }
        if (action === 'tf-yes' || action === 'tf-no') answerTf(action === 'tf-yes');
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
        if (r.audio === 'free') { if (event.key === ' ') { event.preventDefault(); onClick({ target: r.node.querySelector('[data-fc="audio-pause"]') }); } return; }
        if ((event.key === 'z' && (event.ctrlKey || event.metaKey)) || event.key === 'u') { event.preventDefault(); undoLast(); return; }
        if (event.key === ' ' || (event.key === 'Enter' && event.target.matches('[data-card-face], body'))) { event.preventDefault(); flip(); return; }
        if (!r.flipped && /^[vf]$/i.test(event.key) && core.typeOf(findCard(r.ids[r.index])) === 'tf') { event.preventDefault(); answerTf(event.key.toLowerCase() === 'v'); return; }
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
        if (action === 'audio') audio();
        if (action === 'audio-free') audio({ handsFree: true });
        if (action === 'challenge') challenge();
        if (action === 'study-deck') study({ deckIds: [deckId] });
        if (action === 'study-subject') study({ deckIds: subjectDeckIds(button.dataset.subject), title: 'Flashcards' });
        if (action === 'open-subject') { openSubject = button.dataset.subject; if (openSubject !== core.FREE) expanded.add(openSubject); render(); root.scrollIntoView?.({ block: 'start' }); }
        if (action === 'close-subject') { openSubject = ''; render(); }
        if (action === 'heat') heatDetail(deckId);
        if (action === 'inbox') openInbox();
        if (action === 'add-ready') addReady();
        if (action === 'manage-all') manage({});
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
    const aoEntrar = window.KingAbertura?.aoEntrar || (acao => window.addEventListener('king-master-auth-ready', acao));
    aoEntrar(() => setTimeout(migrateNow, 4000));
    window.KingFlashcards = { render, updateDashboard, openInbox, fromNotebook, loadReady, ready, addReady, study, audio, challenge, create: openDrawer, manage, fromError, fromStudy, suggest, syncErrors, migrate: migrateNow, undo: undoMigration, settings };
    if (isOpen()) render(); else updateDashboard();
})();
