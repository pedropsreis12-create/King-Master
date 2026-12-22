/* Flashcards: FSRS-5, baralhos automáticos por conteúdo, fila do dia e migração do SM-2. Sem tela.
 * FSRS: https://github.com/open-spaced-repetition/awesome-fsrs/wiki/The-Algorithm
 * Conteúdo do cartão, estado de memória e histórico ficam separados (cards, states, reviews).
 */
(function (root, factory) {
    const api = factory();
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.KingFlashcardsCore = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
    const DAY = 86400000;
    const text = (value, max) => String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
    const key = value => text(value, 500).normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR');
    const plain = value => key(value).replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const validDate = value => Number.isFinite(Number(value)) && Number(value) > 0;
    const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
    const iso = time => { const d = new Date(time); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

    /* ---------- FSRS-5 (pesos padrão) ---------- */
    const W = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
    const DECAY = -0.5, FACTOR = 19 / 81, MAX_DAYS = 3650;
    const GRADE = { again: 1, hard: 2, good: 3, easy: 4 };
    const STUBBORN = 4, NEW_PER_DAY = 5, CLEANUP = 60, RETENTION = 0.9, SECONDS_PER_CARD = 20;
    const retrievability = (days, s) => Math.pow(1 + FACTOR * Math.max(0, days) / Math.max(0.01, s), DECAY);
    const interval = (s, retention = RETENTION) => s / FACTOR * (Math.pow(retention, 1 / DECAY) - 1);
    const initS = g => Math.max(0.1, W[g - 1]);
    const initD = g => clamp(W[4] - Math.exp(W[5] * (g - 1)) + 1, 1, 10);
    function nextD(d, g) {
        const damped = d + (-W[6] * (g - 3)) * (10 - d) / 9;
        return clamp(W[7] * initD(4) + (1 - W[7]) * damped, 1, 10);
    }
    function recallS(d, s, r, g) {
        const hard = g === 2 ? W[15] : 1, easy = g === 4 ? W[16] : 1;
        return s * (1 + Math.exp(W[8]) * (11 - d) * Math.pow(s, -W[9]) * (Math.exp(W[10] * (1 - r)) - 1) * hard * easy);
    }
    const forgetS = (d, s, r) => Math.min(s, W[11] * Math.pow(d, -W[12]) * (Math.pow(s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r)));
    const shortS = (s, g) => s * Math.exp(W[17] * (g - 3 + W[18]));
    const isNew = state => !state || !validDate(state.lastReviewedAt) || !(Number(state.s) > 0);
    const stubborn = state => (Number(state?.misses) || 0) >= STUBBORN;

    const tomorrow = now => { const day = new Date(now); day.setHours(24, 0, 0, 0); return day.getTime(); };
    /* Estado depois de uma resposta. Errou: volta no dia seguinte (já de manhã), nunca na mesma sessão. Acertou: o intervalo da meta de lembrança. */
    function review(previous, rating, now = Date.now(), { retention = RETENTION } = {}) {
        if (!Object.hasOwn(GRADE, rating)) throw new Error('Resultado de revisão inválido.');
        const g = GRADE[rating], prev = previous || {}, fresh = isNew(prev);
        let s, d;
        if (fresh) { s = initS(g); d = initD(g); }
        else {
            const elapsed = (now - Number(prev.lastReviewedAt)) / DAY, oldS = Number(prev.s), oldD = clamp(Number(prev.d) || 5, 1, 10);
            d = nextD(oldD, g);
            if (elapsed < 1) s = shortS(oldS, g);
            else { const r = retrievability(elapsed, oldS); s = g === 1 ? forgetS(oldD, oldS, r) : recallS(oldD, oldS, r, g); }
        }
        s = clamp(s, 0.1, 36500);
        const days = g === 1 ? 1 : clamp(Math.round(interval(s, clamp(Number(retention) || RETENTION, 0.8, 0.95))), 1, MAX_DAYS);
        return {
            fsrs: 5, s: Math.round(s * 10000) / 10000, d: Math.round(d * 10000) / 10000,
            intervalDays: days, dueAt: g === 1 ? tomorrow(now) : now + Math.round(days * DAY), lastReviewedAt: now, lastRating: rating,
            firstOn: fresh ? iso(now) : prev.firstOn || '',
            reps: (Number(prev.reps ?? prev.repetitions) || 0) + 1,
            lapses: (Number(prev.lapses) || 0) + (g === 1 && !fresh ? 1 : 0),
            misses: (Number(prev.misses) || 0) + (g === 1 ? 1 : 0),
            successes: (Number(prev.successes) || 0) + (g > 1 ? 1 : 0)
        };
    }

    /* SM-2 → FSRS. O intervalo vira a estabilidade (na meta de 90% os dois coincidem) e a facilidade vira a dificuldade.
       A data marcada continua a mesma, para nada vencer de repente. Cartão já revisado nunca volta a ser novo. */
    function fromSM2(old) {
        if (!old || typeof old !== 'object') return {};
        if (old.fsrs) return old;
        if (!validDate(old.lastReviewedAt)) return { ...old, fsrs: 5 };
        const ease = clamp(Number(old.ease) || 2.5, 1.3, 3.5), days = Number(old.intervalDays);
        const s = clamp(Number.isFinite(days) && days > 0 ? Math.max(days, old.lastRating === 'again' ? 0.3 : 0.5) : 1, 0.3, MAX_DAYS);
        const lapses = Math.max(0, Number(old.lapses) || 0);
        return {
            fsrs: 5, s, d: Math.round(clamp(5 - (ease - 2.5) * (5 / 1.2), 1, 10) * 10000) / 10000,
            intervalDays: Number.isFinite(days) && days > 0 ? days : 1,
            dueAt: validDate(old.dueAt) ? Number(old.dueAt) : Number(old.lastReviewedAt) + Math.round(s * DAY),
            lastReviewedAt: Number(old.lastReviewedAt), lastRating: old.lastRating || 'good', firstOn: '',
            reps: Math.max(1, Number(old.repetitions) || 0), lapses, misses: lapses, successes: Math.max(0, Number(old.successes) || 0), fromSM2: true
        };
    }

    /* ---------- dados ---------- */
    const FREE = 'livre';
    const topicDeck = topicId => `t:${topicId}`;
    function ensure(data) {
        if (!data.flashcards || typeof data.flashcards !== 'object' || Array.isArray(data.flashcards)) data.flashcards = {};
        const box = data.flashcards;
        for (const field of ['decks', 'cards', 'reviews', 'trash']) if (!Array.isArray(box[field])) box[field] = [];
        if (!box.states || typeof box.states !== 'object' || Array.isArray(box.states)) box.states = {};
        for (const deck of box.decks) {
            if (!Array.isArray(deck.subjectIds)) deck.subjectIds = deck.subjectId == null || deck.subjectId === '' ? [] : [String(deck.subjectId)];
            deck.subjectIds = [...new Set(deck.subjectIds.map(String))];
            deck.subjectId = deck.subjectIds[0] || '';
        }
        return box;
    }
    function config(data) {
        const raw = ensure(data).config || {};
        // O limite antigo (15) era salvo junto com os outros ajustes: só vale mais de 5 quem escolher de novo (limite: true).
        const asked = clamp(Math.round(Number(raw.newPerDay ?? NEW_PER_DAY)) || 0, 0, 200);
        return { retention: clamp(Number(raw.retention) || RETENTION, 0.8, 0.95), newPerDay: raw.limite ? asked : Math.min(asked, NEW_PER_DAY) };
    }

    /* Cada conteúdo de cada matéria tem o seu baralho. Mais o Baralho livre. */
    function decks(data) {
        const list = [];
        for (const subject of data.cycleItems || []) for (const topic of subject.topicos || []) {
            list.push({ id: topicDeck(topic.id), subjectId: String(subject.id), topicId: String(topic.id), name: text(topic.nome, 120), subjectName: subject.subject });
        }
        list.push({ id: FREE, free: true, subjectId: '', topicId: '', name: 'Baralho livre', subjectName: '' });
        return list;
    }
    /* Cartão de baralho antigo que foi para a lixeira continua guardado, mas fora da revisão.
       Cartão de um conteúdo que deixou de existir cai no Baralho livre (nunca some). */
    const trashed = (data, card) => ensure(data).trash.some(entry => entry.deck?.id === card.deckId);
    /* Cartão que nasceu sozinho de um destaque espera na pasta "Para revisar" até você manter, editar ou arquivar.
       Nada é gravado para isso: a pasta é só quem veio de destaque e ainda não foi decidido. */
    const waiting = card => Boolean(card?.highlightId) && !card.kept && !card.archived;
    const inbox = data => ensure(data).cards.filter(card => waiting(card) && !trashed(data, card));
    function keepCards(data, ids, now = Date.now()) {
        const set = new Set(ids.map(String)); let n = 0;
        for (const card of ensure(data).cards) if (set.has(String(card.id)) && waiting(card)) { card.kept = now; card.updatedAt = now; n++; }
        return n;
    }
    function deckOf(data, card, list = decks(data)) {
        if (card.archived || waiting(card) || trashed(data, card)) return null;
        return list.find(deck => deck.id === card.deckId) || list.find(deck => deck.free);
    }

    /* ---------- migração ---------- */
    const PREFIX = /^(erros|revisao|revisoes)\s+de\s+/;
    function findTopic(data, deck) {
        const subjects = (data.cycleItems || []).filter(subject => !deck.subjectIds?.length || deck.subjectIds.map(String).includes(String(subject.id)));
        const names = [deck.topic, deck.name, ...String(deck.name || '').split(/\s*[·|>/:–—-]\s*/)].map(plain).filter(Boolean).flatMap(name => [name, name.replace(PREFIX, '')]);
        for (const name of names) {
            const hits = subjects.flatMap(subject => (subject.topicos || []).filter(topic => plain(topic.nome) === name).map(topic => ({ subject, topic })));
            if (hits.length === 1) return hits[0];
        }
        return null;
    }
    /* Devolve a cópia de antes (para Desfazer) e um resumo, ou null se não havia nada a fazer. */
    function migrate(data, now = Date.now()) {
        const box = ensure(data);
        if (box.version >= 2 || box.migrationUndone) return null;
        const backup = structuredClone(box), report = { cards: box.cards.length, toTopic: 0, toFree: 0, states: 0 };
        const target = new Map();
        for (const deck of box.decks) { const hit = findTopic(data, deck); target.set(deck.id, hit ? topicDeck(hit.topic.id) : FREE); }
        for (const card of box.cards) {
            if (box.trash.some(entry => entry.deck?.id === card.deckId)) continue;
            const old = box.decks.find(deck => deck.id === card.deckId), to = target.get(card.deckId) || FREE;
            if (to === FREE) { report.toFree++; if (old) { card.oldDeck = text(old.name, 80); if (old.subjectId) card.subjectId = String(old.subjectId); } }
            else report.toTopic++;
            card.deckId = to;
        }
        for (const [id, state] of Object.entries(box.states)) { box.states[id] = fromSM2(state); if (validDate(state?.lastReviewedAt)) report.states++; }
        box.legacyDecks = box.decks.map(deck => ({ id: deck.id, name: deck.name, topic: deck.topic || '', subjectIds: deck.subjectIds }));
        box.decks = [];
        box.version = 2; box.migratedAt = now;
        return { backup, report };
    }
    const UNDO_DAYS = 7;
    const canUndo = (backup, now = Date.now()) => Boolean(backup?.data && validDate(backup.at) && now - backup.at < UNDO_DAYS * DAY);

    /* ---------- fila ---------- */
    const newToday = (data, today) => Object.values(ensure(data).states).filter(state => state?.firstOn === today).length;
    /* Um de cada matéria por vez, na ordem em que aparecem. Assim nunca há 20 seguidos da mesma. */
    function interleave(list, groupOf) {
        const groups = new Map();
        for (const item of list) { const g = String(groupOf(item) ?? ''); if (!groups.has(g)) groups.set(g, []); groups.get(g).push(item); }
        const queues = [...groups.values()], out = [];
        while (out.length < list.length) for (const queue of queues) if (queue.length) out.push(queue.shift());
        return out;
    }
    /* Vencidos (todos, mas no máximo 60 por sessão de limpeza) + novos até o limite do dia. */
    function queue(data, { now = Date.now(), deckIds = null, newLimit = null } = {}) {
        const box = ensure(data), list = decks(data), cfg = config(data), today = iso(now);
        const allowed = deckIds ? new Set(deckIds) : null, rows = [];
        for (const card of box.cards) {
            const deck = deckOf(data, card, list);
            if (!deck || (allowed && !allowed.has(deck.id))) continue;
            rows.push({ card, deck, state: box.states[card.id] });
        }
        const due = rows.filter(row => !isNew(row.state) && Number(row.state.dueAt) <= now).sort((a, b) => Number(a.state.dueAt) - Number(b.state.dueAt));
        const left = Math.max(0, (newLimit ?? cfg.newPerDay) - newToday(data, today));
        const freshAll = rows.filter(row => isNew(row.state)).sort((a, b) => (Number(a.card.createdAt) || 0) - (Number(b.card.createdAt) || 0));
        const fresh = freshAll.slice(0, left), picked = due.slice(0, CLEANUP);
        const items = interleave([...picked, ...fresh], row => row.deck.subjectId || row.card.subjectId || row.deck.id);
        return { items, due: due.length, fresh: fresh.length, newWaiting: freshAll.length, cleanup: due.length > CLEANUP, minutes: Math.max(1, Math.ceil(items.length * SECONDS_PER_CARD / 60)) };
    }
    /* Números de todos os baralhos numa passada só: vencidos, novos, teimosos e quantos vencem
       em cada um dos próximos 7 dias (hoje inclui os atrasados). */
    const blankStats = () => ({ total: 0, due: 0, new: 0, stubborn: 0, learned: 0, week: Array(7).fill(0), next: 0 });
    function statsByDeck(data, now = Date.now()) {
        const box = ensure(data), list = decks(data), byId = new Map(list.map(deck => [deck.id, deck])), free = list.at(-1), start = new Date(now), out = new Map();
        start.setHours(0, 0, 0, 0);
        for (const card of box.cards) {
            if (card.archived || waiting(card) || trashed(data, card)) continue;
            const deck = byId.get(card.deckId) || free, state = box.states[card.id];
            if (!out.has(deck.id)) out.set(deck.id, blankStats());
            const row = out.get(deck.id);
            row.total++;
            if (isNew(state)) { row.new++; continue; }
            if (stubborn(state)) row.stubborn++;
            if (Number(state.s) >= 21) row.learned++;
            const at = Number(state.dueAt), day = Math.max(0, Math.floor((at - start.getTime()) / DAY));
            if (at <= now) row.due++;
            else if (!row.next || at < row.next) row.next = at;
            if (day < 7) row.week[day]++;
        }
        return out;
    }
    const deckStats = (data, deckId, now = Date.now()) => statsByDeck(data, now).get(deckId) || blankStats();
    const dueCards = (data, deckId = '', now = Date.now()) => queue(data, { now, deckIds: deckId ? [deckId] : null, newLimit: Infinity }).items.map(row => row.card);

    /* Acertar cartões de um conteúdo conta como contato leve para a Memória. topicId → último acerto. */
    const seen = new WeakMap();
    function contacts(data) {
        const box = ensure(data), cached = seen.get(box.reviews);
        if (cached && cached.length === box.reviews.length && cached.cards === box.cards.length) return cached.out;
        const byId = new Map(box.cards.map(card => [card.id, card])), out = {};
        for (const entry of box.reviews) {
            if (!entry || entry.rating === 'again') continue;
            const deckId = String(byId.get(entry.cardId)?.deckId || ''), topicId = entry.topicId || (deckId.startsWith('t:') ? deckId.slice(2) : '');
            if (topicId && Number(entry.at) > (out[topicId] || 0)) out[topicId] = Number(entry.at);
        }
        seen.set(box.reviews, { length: box.reviews.length, cards: box.cards.length, out });
        return out;
    }

    /* ---------- criação ---------- */
    function normalizeCandidate(item) {
        if (!item || typeof item !== 'object') return null;
        const front = text(item.front ?? item.frente ?? item.pergunta, 400);
        const back = text(item.back ?? item.verso ?? item.resposta, 800);
        if (front.length < 3 || back.length < 1 || key(front) === key(back)) return null;
        return { front, back };
    }
    /* Parecido demais: palavras (sem acento, sem palavras vazias, cortadas em 6 letras) quase todas iguais. */
    function words(value) {
        const plain = key(String(value ?? '').replace(/\{\{([^{}]+)\}\}/g, (m, inner) => inner.split('::')[0]));
        return [...new Set(plain.split(/[^a-z0-9]+/).filter(word => word.length > 2 && !STOP.has(word) && !['qual', 'quais', 'the', 'and'].includes(word)).map(word => word.slice(0, 6)))];
    }
    function similarity(a, b) {
        const A = words(a), B = new Set(words(b));
        if (!A.length || !B.size) return 0;
        const common = A.filter(word => B.has(word)).length, small = Math.min(A.length, B.size);
        return Math.max(common / (A.length + B.size - common), small >= 3 ? common / small * 0.75 : 0);
    }
    const NEAR = 0.6;
    const nearDuplicate = (value, list = []) => list.some(other => similarity(value, other) >= NEAR);
    /* Lista curta dos cartões do deck para a IA não repetir (mais novos primeiro, um por grupo de lacunas). */
    function avoidList(cards = [], limit = 40) {
        const out = [], groups = new Set();
        for (const card of [...cards].filter(card => !card.archived).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0))) {
            if (card.cloze?.group) { if (groups.has(card.cloze.group)) continue; groups.add(card.cloze.group); }
            const front = text(card.cloze?.text || card.front, 120), back = card.cloze ? '' : text(card.back, 50);
            if (front) out.push(back ? `${front} → ${back}` : front);
            if (out.length >= limit) break;
        }
        return out;
    }
    function validateCandidates(raw, existing = [], limit = 20) {
        const items = Array.isArray(raw) ? raw : Array.isArray(raw?.cards) ? raw.cards : Array.isArray(raw?.flashcards) ? raw.flashcards : [];
        const seen = new Set(existing.map(card => key(card.front))), olds = existing.filter(card => !card.archived).map(card => card.cloze?.text || card.front);
        const result = [];
        for (const item of items.slice(0, 60)) {
            const card = normalizeCandidate(item);
            if (!card || card.front.length < 8 || card.back.length < 2 || seen.has(key(card.front))) continue;
            // Quase igual a um cartão que já existe (ou a outro desta mesma leva): fica de fora.
            if (nearDuplicate(card.front, olds) || nearDuplicate(card.front, result.map(other => other.front))) continue;
            seen.add(key(card.front)); result.push(card);
            if (result.length >= limit) break;
        }
        return result;
    }
    function addCard(data, { deckId = FREE, front, back, makeId, now = Date.now(), ...extra }) {
        const box = ensure(data), candidate = normalizeCandidate({ front, back });
        if (!candidate || typeof makeId !== 'function') return { created: false, reason: 'invalid' };
        if (box.cards.some(card => card.deckId === deckId && key(card.front) === key(candidate.front))) return { created: false, reason: 'duplicate' };
        const card = { id: makeId('card'), deckId, ...candidate, ...extra, createdAt: now, updatedAt: now };
        box.cards.push(card);
        return { created: true, card };
    }

    /* Cartão vindo da IA com tipo: lacuna ({{ }}) vira grupo de lacunas; "Verdadeiro/Falso — porquê" vira V ou F; o resto, pergunta. */
    function addTyped(data, { deckId = FREE, front, back, kind = 'misto', makeId, now = Date.now(), ...extra }) {
        const box = ensure(data), raw = text(front, 600);
        if (typeof makeId !== 'function') return { created: false, reason: 'invalid' };
        if (/\{\{[^{}]+\}\}/.test(raw)) {
            const full = parseCloze(raw).text;
            if (box.cards.some(card => card.deckId === deckId && !card.archived && key(card.cloze?.text || '') === key(full))) return { created: false, reason: 'duplicate' };
            const out = saveClozeGroup(data, { deckId, raw, makeId, now, ...extra });
            if (out.ok && out.created.length) return { created: true, card: out.created[0], cards: out.created };
        }
        const tf = kind === 'vf' && /^\s*(verdadeiro|falso)\b[\s\u2014\u2013:.,-]*([\s\S]*)$/i.exec(String(back ?? ''));
        if (tf) {
            const made = tfCard({ statement: raw, truth: /^v/i.test(tf[1]), why: tf[2] });
            if (made) {
                if (box.cards.some(card => card.deckId === deckId && key(card.front) === key(made.front))) return { created: false, reason: 'duplicate' };
                const card = { id: makeId('card'), deckId, ...made, ...extra, createdAt: now, updatedAt: now };
                box.cards.push(card);
                return { created: true, card, cards: [card] };
            }
        }
        const result = addCard(data, { deckId, front: raw.replace(/\{\{([^{}]+)\}\}/g, (m, inner) => inner.split('::')[0]), back, makeId, now, ...extra });
        return result.created ? { ...result, cards: [result.card] } : result;
    }

    /* ---------- cartões prontos dos cadernos (cadernos/flashcards.json) ----------
       O id é assunto + posição ("mat-01.8#fc3"): na lista de um assunto só se acrescenta no fim.
       Cada cartão entra uma vez só (box.fromCadernos), mesmo que depois você apague. */
    function readyCards(data, raw, itemsOf = topic => topic.itens || []) {
        const box = ensure(data), done = new Set((box.fromCadernos || []).map(String)), out = [];
        for (const card of box.cards) if (/^arq:.+#fc\d+$/.test(card.alvo || '')) done.add(card.alvo.slice(4));
        const topics = (data.cycleItems || []).flatMap(subject => (subject.topicos || []).map(topic => ({ subject, topic })));
        for (const [assunto, list] of Object.entries(raw?.cartoes || {})) {
            const hit = topics.find(({ topic }) => String(topic.base || '') === assunto || (itemsOf(topic) || []).some(item => String(item.id) === assunto));
            if (!hit || !Array.isArray(list)) continue;
            list.forEach((pair, i) => { const id = `${assunto}#fc${i + 1}`; if (!done.has(id) && Array.isArray(pair)) out.push({ id, assunto, subjectId: String(hit.subject.id), deckId: topicDeck(hit.topic.id), front: pair[0], back: pair[1] }); });
        }
        return out;
    }
    /* Um de cada matéria por vez, para os 5 novos do dia virem misturados. */
    function addReady(data, rows, { makeId, now = Date.now(), labelOf = () => 'Caderno' } = {}) {
        const box = ensure(data), done = new Set((box.fromCadernos || []).map(String)), made = [];
        interleave(rows, row => row.subjectId).forEach((row, i) => {
            const result = addTyped(data, { deckId: row.deckId, front: row.front, back: row.back, kind: /^(Verdadeiro|Falso) — /.test(row.back) ? 'vf' : 'misto', makeId, now: now + i, alvo: `arq:${row.id}`, source: 'caderno', sourceLabel: text(labelOf(row), 100) });
            if (result.created) made.push(...result.cards);
            if (result.created || result.reason === 'duplicate') done.add(row.id);
        });
        box.fromCadernos = [...done];
        return made;
    }

    /* Erro do Caderno → 1 cartão. Pergunta: o ponto onde errei. Resposta: a regra certa. */
    function cardFromError(item) {
        const back = text(item?.regra || item?.respostaCorreta, 800);
        if (!back) return null;
        const point = text(item.gatilho, 300), stem = text(item.questao, 220);
        const front = point ? `${point}${/[?:]$/.test(point) ? '' : ' — qual é a regra?'}` : stem.length >= 12 ? `Onde errei: “${stem}${text(item.questao, 2000).length > 220 ? '…' : ''}”` : '';
        return front ? normalizeCandidate({ front, back }) : null;
    }
    /* Só erros registrados depois de "since". Cada erro vira cartão uma vez só, mesmo que o cartão seja apagado. */
    function syncErrors(data, { errors = [], since = 0, makeId, now = Date.now(), topicIdOf = () => '' }) {
        const box = ensure(data), done = new Set((box.fromErrors || []).map(String)), made = [];
        for (const item of errors) {
            if (!item || done.has(String(item.id)) || (Number(item.criadoEm) || 0) < since) continue;
            if (box.cards.some(card => String(card.sourceErrorId) === String(item.id))) { done.add(String(item.id)); continue; }
            const candidate = cardFromError(item);
            if (!candidate) continue;
            const topicId = topicIdOf(item), deckId = topicId ? topicDeck(topicId) : FREE;
            const result = addCard(data, { deckId, ...candidate, makeId, now, sourceErrorId: item.id, fromError: true, sourceLabel: 'Veio do erro' });
            done.add(String(item.id));
            if (result.created) made.push(result.card);
        }
        if (made.length || done.size !== (box.fromErrors || []).length) box.fromErrors = [...done].slice(-3000);
        return made;
    }

    /* ---------- destaque do Caderno → cartão de lacuna ----------
       Esconde a palavra-chave do trecho destacado (ou o trecho inteiro, se for curto e houver a frase em volta). */
    const BLANK = '[…]';
    const STOP = new Set('a o as os um uma uns umas de da do das dos e em no na nos nas que se por para com sem ao aos pelo pela pelos pelas mais menos como ou seu sua seus suas este esta esse essa isso isto entre sobre quando onde muito tambem sao ser foi tem pode cada'.split(' '));
    const escRe = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    /* A frase do texto onde o trecho está (até 400 letras). */
    function sentenceAround(full, quote, offset = 0) {
        full = String(full || ''); quote = text(quote, 1500);
        if (!quote) return '';
        const flat = full.replace(/\s+/g, ' '), at = flat.slice(offset, offset + quote.length) === quote ? offset : flat.indexOf(quote);
        if (at < 0) return '';
        const before = flat.slice(0, at), after = flat.slice(at + quote.length);
        const start = Math.max(before.lastIndexOf('. '), before.lastIndexOf('? '), before.lastIndexOf('! '), before.lastIndexOf(': ')) + 1;
        const m = after.search(/[.?!](\s|$)/), end = m < 0 ? after.length : m + 1;
        let out = (before.slice(start) + quote + after.slice(0, end)).trim();
        if (out.length > 400) out = (before.slice(-120) + quote + after.slice(0, 120)).trim();
        return text(out, 400);
    }
    function keyword(quote) {
        const words = (quote.match(/[\p{L}\p{N}][\p{L}\p{N}-]*/gu) || []).filter(word => !STOP.has(plain(word)) && (word.length >= 4 || /\d/.test(word)));
        return words.sort((a, b) => (/\d/.test(b) - /\d/.test(a)) || b.length - a.length)[0] || '';
    }
    function clozeOf(quote, ctx = '') {
        const q = text(quote, 400), c = text(ctx, 400);
        if (q.length < 2) return null;
        const inside = c && c !== q && c.includes(q);
        if (inside && c.length >= q.length + 12 && q.split(' ').length <= 8) return normalizeCandidate({ front: c.replace(q, BLANK), back: q });
        const word = keyword(q);
        if (!word) return inside ? normalizeCandidate({ front: c.replace(q, BLANK), back: q }) : null;
        const hidden = q.replace(new RegExp(`(^|[^\\p{L}\\p{N}])${escRe(word)}(?=$|[^\\p{L}\\p{N}])`, 'u'), `$1${BLANK}`);
        if (hidden === q) return null;
        return normalizeCandidate({ front: inside && c.length <= 300 ? c.replace(q, hidden) : hidden, back: word });
    }
    /* "12 cartões vindos deste caderno": só conta os que você quis (mantidos da pasta ou criados com a IA). Não cria nada. */
    function fromNotebook(data, { alvos = [], notebook = '' } = {}) {
        const prefixes = alvos.map(String).filter(Boolean);
        return ensure(data).cards.filter(card => !card.archived && !waiting(card) && ((card.alvo && prefixes.some(p => card.alvo === p || card.alvo.startsWith(p))) || (notebook && card.notebook === notebook))).length;
    }

    /* ---------- tipos de cartão ----------
       Lacuna: {{resposta}} ou {{resposta::dica}}. Cada lacuna vira um cartão (mesmo grupo).
       Fórmula: qualquer texto com $...$ (KaTeX). V/F: frase + verdade. Imagem: áreas escondidas (uma por cartão). */
    const CLOZE_RE = /\{\{([^{}]+)\}\}/g, MAX_IMAGE = 200 * 1024;
    const answerOf = inner => inner.split('::')[0].trim();
    function parseCloze(raw) {
        const t = String(raw ?? '').replace(/[ \t]+/g, ' ').trim().slice(0, 600), list = [];
        t.replace(CLOZE_RE, (m, inner) => { const answer = answerOf(inner); if (answer) list.push({ answer, hint: (inner.split('::')[1] || '').trim() }); return m; });
        return { text: t, list };
    }
    function clozeCards(raw) {
        const { text: t, list } = parseCloze(raw);
        const back = t.replace(CLOZE_RE, (m, inner) => answerOf(inner) || m);
        return list.map((item, i) => {
            let k = -1;
            const front = t.replace(CLOZE_RE, (m, inner) => { const a = answerOf(inner); if (!a) return m; k++; return k === i ? '[' + (item.hint || '…') + ']' : a; });
            return { front: text(front, 400), back: text(back, 800), answer: item.answer, index: i };
        }).filter(card => card.front !== card.back);
    }
    /* Salva (ou reescreve) um grupo de lacunas. Lacuna que sumiu do texto: cartão arquivado, sem perder o histórico. */
    function saveClozeGroup(data, { deckId = FREE, raw, group = '', makeId, now = Date.now(), ...extra }) {
        const box = ensure(data), made = clozeCards(raw);
        if (!made.length) return { ok: false, reason: 'no-cloze' };
        const id = group || makeId('cloze'), old = box.cards.filter(card => card.cloze?.group === id), full = parseCloze(raw).text;
        const out = { ok: true, group: id, created: [], updated: 0, archived: 0 };
        made.forEach((item, i) => {
            const card = old.find(c => c.cloze.index === i), cloze = { group: id, index: i, text: full, answer: item.answer };
            if (card) { Object.assign(card, { deckId, front: item.front, back: item.back, cloze, updatedAt: now }); delete card.archived; out.updated++; }
            else { const fresh = { id: makeId('card'), deckId, front: item.front, back: item.back, type: 'cloze', cloze, ...extra, createdAt: now, updatedAt: now }; box.cards.push(fresh); out.created.push(fresh); }
        });
        for (const card of old) if (card.cloze.index >= made.length && !card.archived) { card.archived = true; card.updatedAt = now; out.archived++; }
        return out;
    }
    function tfCard({ statement, truth, why = '' } = {}) {
        const front = text(statement, 400);
        if (front.length < 5 || typeof truth !== 'boolean') return null;
        return { front, back: text((truth ? 'Verdadeiro' : 'Falso') + (text(why, 700) ? ' — ' + text(why, 700) : ''), 800), type: 'tf', tf: truth };
    }
    const r4 = value => Math.round(value * 10000) / 10000;
    function cleanRects(rects) {
        return (Array.isArray(rects) ? rects : []).map(rect => {
            const x = clamp(Number(rect?.x) || 0, 0, 1), y = clamp(Number(rect?.y) || 0, 0, 1);
            return { x: r4(x), y: r4(y), w: r4(clamp(Number(rect?.w) || 0, 0, 1 - x)), h: r4(clamp(Number(rect?.h) || 0, 0, 1 - y)), label: text(rect?.label, 120) };
        }).filter(rect => rect.w >= 0.01 && rect.h >= 0.01).slice(0, 30);
    }
    function occlusionCards({ imageId, title = '', rects } = {}) {
        const list = cleanRects(rects), name = text(title, 80) || 'Imagem';
        if (!imageId) return [];
        return list.map((rect, i) => ({ front: name + ' · área ' + (i + 1) + ' de ' + list.length, back: rect.label || 'Área ' + (i + 1), type: 'occlusion', occlusion: { imageId: String(imageId), rects: list, target: i } }));
    }
    const imageBytes = dataUrl => { const s = String(dataUrl || ''), i = s.indexOf(','); return i < 0 ? 0 : Math.ceil((s.length - i - 1) * 3 / 4); };
    /* Texto com fórmulas: separa $...$ (e $$...$$) do resto. "R$ 5" não é fórmula. */
    function splitMath(raw) {
        const src = String(raw ?? ''), out = [], re = /\$\$([^$]+)\$\$|\$([^$\n]+)\$/g;
        let last = 0, m;
        while ((m = re.exec(src))) {
            const inner = m[1] ?? m[2];
            if (m[2] != null && (/^\s|\s$/.test(inner) || /^\d+([.,]\d+)?$/.test(inner.trim()))) { re.lastIndex = m.index + 1; continue; }
            if (m.index > last) out.push({ text: src.slice(last, m.index) });
            out.push({ tex: inner.trim(), display: m[1] != null });
            last = re.lastIndex;
        }
        if (last < src.length) out.push({ text: src.slice(last) });
        return out;
    }
    const hasMath = raw => splitMath(raw).some(part => part.tex);
    const typeOf = card => card?.type || (card?.cloze ? 'cloze' : card?.occlusion ? 'occlusion' : typeof card?.tf === 'boolean' ? 'tf' : hasMath(card?.front) || hasMath(card?.back) ? 'formula' : 'qa');

    /* ---------- modo áudio: texto falável (fórmulas lidas em português) ---------- */
    const GREEK = { alpha: 'alfa', beta: 'beta', gamma: 'gama', Delta: 'delta', delta: 'delta', theta: 'teta', lambda: 'lâmbda', mu: 'mi', pi: 'pi', rho: 'rô', sigma: 'sigma', Sigma: 'somatório', omega: 'ômega', Omega: 'ômega', phi: 'fi', epsilon: 'épsilon' };
    function texToWords(tex) {
        let t = String(tex || '');
        for (let i = 0; i < 4; i++) {
            t = t.replace(/\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}/g, ' $1 sobre $2 ')
                .replace(/\\sqrt\{([^{}]*)\}/g, ' raiz quadrada de $1 ')
                .replace(/\^\{?2\}?/g, ' ao quadrado ').replace(/\^\{?3\}?/g, ' ao cubo ')
                .replace(/\^\{([^{}]*)\}/g, ' elevado a $1 ').replace(/\^(\w)/g, ' elevado a $1 ')
                .replace(/_\{([^{}]*)\}/g, ' $1 ').replace(/_(\w)/g, ' $1 ');
        }
        t = t.replace(/\\([A-Za-z]+)/g, (m, name) => GREEK[name] ? ' ' + GREEK[name] + ' ' : name === 'cdot' || name === 'times' ? ' vezes ' : name === 'div' ? ' dividido por ' : name === 'approx' ? ' aproximadamente ' : name === 'leq' ? ' menor ou igual a ' : name === 'geq' ? ' maior ou igual a ' : name === 'neq' ? ' diferente de ' : name === 'to' || name === 'rightarrow' ? ' vai para ' : ' ');
        return t.replace(/=/g, ' igual a ').replace(/\+/g, ' mais ').replace(/(\s|^)-(\s|$)/g, ' menos ').replace(/(\w)\s*-\s*(\w)/g, '$1 menos $2')
            .replace(/\//g, ' dividido por ').replace(/[{}]/g, ' ').replace(/\s+/g, ' ').trim();
    }
    function speakable(raw) {
        const out = splitMath(String(raw ?? '').replace(/\{\{([^{}]+)\}\}/g, (m, inner) => answerOf(inner) || ' ')).map(part => part.tex ? texToWords(part.tex) : part.text).join(' ');
        return out.replace(/\[(…|\.\.\.)\]/g, ' lacuna ').replace(/\[([^\]]+)\]/g, ' lacuna, dica: $1 ').replace(/\s+/g, ' ').trim();
    }
    const audible = card => typeOf(card) !== 'occlusion';

    /* ---------- Desafio relâmpago: 60 s, só cartões já vistos, V/F e lacunas curtas. NÃO mexe no FSRS. ---------- */
    const CHALLENGE_SECONDS = 60, SHORT = 40;
    function seenCards(data, { subjectId = '' } = {}) {
        const box = ensure(data), list = decks(data);
        return box.cards.map(card => ({ card, deck: deckOf(data, card, list) })).filter(row => row.deck && !isNew(box.states[row.card.id]) && (!subjectId || String(row.deck.subjectId) === String(subjectId)));
    }
    /* Resposta curta de uma lacuna (cartão {{ }} ou destaque do caderno). */
    function clozeAnswer(card) {
        if (card.cloze?.answer) return text(card.cloze.answer, SHORT + 1);
        if ((card.source === 'destaque' || card.cloze === true) && /\[[^\]]*\]/.test(card.front)) return text(card.back, SHORT + 1);
        return '';
    }
    function shuffle(list, rand) { const out = [...list]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; }
    function challengeItems(data, { subjectId = '', rand = Math.random } = {}) {
        const rows = seenCards(data, { subjectId }), items = [];
        const answers = rows.map(row => clozeAnswer(row.card)).filter(a => a && a.length <= SHORT);
        for (const { card, deck } of rows) {
            if (typeOf(card) === 'tf') { items.push({ cardId: card.id, kind: 'tf', prompt: card.front, truth: card.tf, subjectId: deck.subjectId }); continue; }
            const answer = clozeAnswer(card);
            if (!answer || answer.length > SHORT) continue;
            const others = [...new Set(answers.filter(a => key(a) !== key(answer)))];
            if (others.length < 2) continue;
            items.push({ cardId: card.id, kind: 'cloze', prompt: card.front, answer, options: shuffle([answer, ...shuffle(others, rand).slice(0, 2)], rand), subjectId: deck.subjectId });
        }
        return shuffle(items, rand);
    }
    const challengeBest = (data, subjectId = '') => Math.max(0, ...(ensure(data).challenges || []).filter(c => String(c.subjectId || '') === String(subjectId || '')).map(c => Number(c.right) || 0));
    function saveChallenge(data, { subjectId = '', right = 0, wrong = 0, at = Date.now(), seconds = CHALLENGE_SECONDS } = {}) {
        const box = ensure(data), best = challengeBest(data, subjectId), entry = { at, subjectId: String(subjectId || ''), right: Math.max(0, right | 0), wrong: Math.max(0, wrong | 0), seconds };
        box.challenges = [...(box.challenges || []), entry].slice(-500);
        return { entry, record: entry.right > best, best: Math.max(best, entry.right), xp: entry.right };
    }
    const challengeDays = data => new Set((data?.flashcards?.challenges || []).filter(c => (Number(c.right) || 0) + (Number(c.wrong) || 0) > 0).map(c => iso(c.at)));

    /* ---------- tela principal: matérias fechadas, mapa de erros e gerenciar ---------- */
    /* Soma dos baralhos de cada matéria (o Baralho livre fica com a chave FREE). */
    function subjectStats(data, now = Date.now()) {
        const byDeck = statsByDeck(data, now), list = decks(data), out = new Map();
        for (const deck of list) {
            const row = byDeck.get(deck.id); if (!row) continue;
            const id = deck.free ? FREE : String(deck.subjectId);
            if (!out.has(id)) out.set(id, { ...blankStats(), decks: 0 });
            const sum = out.get(id);
            for (const field of ['total', 'due', 'new', 'stubborn', 'learned']) sum[field] += row[field];
            row.week.forEach((n, i) => { sum.week[i] += n; });
            if (row.next && (!sum.next || row.next < sum.next)) sum.next = row.next;
            sum.decks++;
        }
        return out;
    }
    /* Mapa de erros: por conteúdo, quantos cartões (tamanho) e a taxa de erro nas revisões recentes (cor). */
    function heatmap(data, { now = Date.now(), days = 90 } = {}) {
        const box = ensure(data), list = decks(data), since = now - days * DAY, byId = new Map(box.cards.map(card => [card.id, card])), rows = new Map();
        for (const card of box.cards) {
            const deck = deckOf(data, card, list);
            if (!deck || deck.free) continue;
            if (!rows.has(deck.id)) rows.set(deck.id, { deckId: deck.id, subjectId: deck.subjectId, topicId: deck.topicId, name: deck.name, cards: 0, reviews: 0, misses: 0, rate: null });
            rows.get(deck.id).cards++;
        }
        for (const entry of box.reviews) {
            if (!entry || Number(entry.at) < since) continue;
            const card = byId.get(entry.cardId), row = card && rows.get(card.deckId);
            if (!row) continue;
            row.reviews++;
            if (entry.rating === 'again') row.misses++;
        }
        for (const row of rows.values()) row.rate = row.reviews ? row.misses / row.reviews : null;
        return [...rows.values()];
    }
    /* Cor do mapa: sem revisão (cinza), até 15% (verde), até 35% (amarelo), acima (vermelho). */
    const heatLevel = rate => rate == null ? 'none' : rate <= 0.15 ? 'low' : rate <= 0.35 ? 'mid' : 'high';
    function mostMissed(data, deckId, limit = 5) {
        const box = ensure(data), misses = new Map();
        for (const entry of box.reviews) if (entry?.rating === 'again') misses.set(entry.cardId, (misses.get(entry.cardId) || 0) + 1);
        return box.cards.filter(card => card.deckId === deckId && !card.archived && !waiting(card))
            .map(card => ({ card, misses: Math.max(misses.get(card.id) || 0, Number(box.states[card.id]?.misses) || 0) }))
            .filter(row => row.misses > 0).sort((a, b) => b.misses - a.misses).slice(0, limit);
    }
    /* Arquivar tira da revisão sem apagar nada (estado e histórico continuam). */
    function archiveCards(data, ids, archived = true, now = Date.now()) {
        const set = new Set(ids.map(String)); let n = 0;
        for (const card of ensure(data).cards) {
            if (!set.has(String(card.id)) || !!card.archived === archived) continue;
            if (archived) card.archived = true; else { delete card.archived; if (card.highlightId) card.kept = now; }
            card.updatedAt = now; n++;
        }
        return n;
    }

    return { DAY, W, DECAY, FACTOR, GRADE, STUBBORN, NEW_PER_DAY, CLEANUP, RETENTION, FREE, UNDO_DAYS, SECONDS_PER_CARD,
        retrievability, interval, initS, initD, nextD, recallS, forgetS, shortS, review, fromSM2, isNew, stubborn,
        ensure, config, decks, deckOf, topicDeck, findTopic, migrate, canUndo, newToday, interleave, queue, statsByDeck, deckStats, dueCards, contacts,
        normalizeCandidate, validateCandidates, addCard, addTyped, words, similarity, nearDuplicate, avoidList, readyCards, addReady, cardFromError, syncErrors, key, text, iso,
        BLANK, sentenceAround, keyword, clozeOf, waiting, inbox, keepCards, fromNotebook,
        MAX_IMAGE, parseCloze, clozeCards, saveClozeGroup, tfCard, cleanRects, occlusionCards, imageBytes, splitMath, hasMath, typeOf,
        texToWords, speakable, audible, CHALLENGE_SECONDS, seenCards, clozeAnswer, challengeItems, challengeBest, saveChallenge, challengeDays,
        subjectStats, heatmap, heatLevel, mostMissed, archiveCards };
});
