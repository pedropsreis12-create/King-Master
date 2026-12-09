/* Sessão do dia: minutos, montagem, previsão e intervalos. Sem tela. */
(function (root, factory) { const api = factory(); if (typeof module !== 'undefined' && module.exports) module.exports = api; root.KingRevisoesCore = api; })(typeof globalThis !== 'undefined' ? globalThis : this, () => {
    // Assunto novo: 1 dia (revisão relâmpago), depois 3, depois 7; daí cresce com Com esforço e Fácil. Esqueci volta para 1 dia.
    const FIRST_INTERVAL = 1, FORGOT_INTERVAL = 1, LADDER = [1, 3, 7], MIN_GROWN = 3, MASTER_INTERVAL = 60, MAX_INTERVAL = 365, ANSWERS = ['esqueci', 'esforco', 'facil'];
    // Revisões criadas antes da mudança (dez/2026) continuam como estavam: a de 24h aparece em 7 dias.
    const LEGACY_FIRST = 7, LEGACY_BEFORE = 1796776800000;
    const legacy = item => { const made = Number(item?.criadoEm) || Number(item?.id) || 0; return made > 0 && made < LEGACY_BEFORE; };
    // Primeira revisão (relâmpago): ~5 min.
    const FLASH_MINUTES = 5;
    const MINUTES = { review: 6, error: 4, card: 1 };
    const limit = value => Math.max(5, Math.min(90, Math.round(Number(value) || 20)));
    // Meio dia arredonda para o par: 7 → 18 → 45 → 112.
    function round(value) { const base = Math.floor(value); return value - base === .5 ? base % 2 ? base + 1 : base : Math.round(value); }
    function addDays(iso, days) { const [y, m, d] = iso.split('-').map(Number), date = new Date(y, m - 1, d + days, 12); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
    const daysBetween = (from, to) => Math.round((new Date(`${to}T12:00:00`) - new Date(`${from}T12:00:00`)) / 86400000);
    const minutes = list => list.reduce((sum, entry) => sum + (entry.minutes ?? MINUTES[entry.kind] ?? 5), 0);
    function next(interval, answer, previous = []) {
        if (!ANSWERS.includes(answer)) throw new Error('Resposta de revisão inválida.');
        const current = Math.max(1, Number(interval) || FIRST_INTERVAL);
        if (answer === 'esqueci') return { interval: FORGOT_INTERVAL, mastered: false, weak: true };
        if (current < LADDER.at(-1)) return { interval: LADDER.find(days => days > current), mastered: false, weak: false };
        const mastered = answer === 'facil' && current >= MASTER_INTERVAL && previous.at(-1) === 'facil';
        return { interval: Math.min(MAX_INTERVAL, answer === 'facil' ? round(current * 2.5) : Math.max(MIN_GROWN, round(current * 1.2))), mastered, weak: false };
    }
    /* Dia cheio: usa o vizinho mais vazio, nunca antes de amanhã. */
    function level(date, load, budget, today) {
        const count = iso => Number(load[iso]) || 0;
        if (count(date) < budget) return date;
        const best = [addDays(date, -1), addDays(date, 1)].filter(iso => iso > today).sort((a, b) => count(a) - count(b))[0];
        return best && count(best) < count(date) ? best : date;
    }
    /* A mais atrasada, depois a de maior peso, depois a de pior acerto. */
    const order = entries => [...entries].sort((a, b) => String(a.due).localeCompare(String(b.due)) || (Number(b.weight) || 0) - (Number(a.weight) || 0) || (a.performance ?? 1) - (b.performance ?? 1) || String(a.key).localeCompare(String(b.key)));
    /* Intercala matérias: uma de cada vez, na ordem de prioridade. Nunca uma fila longa da mesma. */
    function mix(list) {
        const groups = new Map();
        for (const entry of list) { const id = String(entry.subject?.id ?? entry.key); if (!groups.has(id)) groups.set(id, []); groups.get(id).push(entry); }
        const queues = [...groups.values()], out = [];
        while (out.length < list.length) for (const queue of queues) if (queue.length) out.push(queue.shift());
        return out;
    }
    /* Enche a sessão até o limite de minutos. Sempre cabe pelo menos um. */
    function build(entries, { today, budget, spent = 0 }) {
        const due = order(entries.filter(entry => entry.due && entry.due <= today)), list = [], overflow = [];
        let used = Math.max(0, spent);
        for (const entry of due) { const cost = minutes([entry]); if (used + cost <= budget || (!list.length && used < budget)) { list.push(entry); used += cost; } else overflow.push(entry); }
        return { today: mix(list), overflow, due, overdue: due.filter(entry => entry.due < today).length, minutes: minutes(list), overdueMinutes: minutes(due.filter(entry => entry.due < today)) };
    }
    /* O que sobra de hoje já aparece em amanhã. */
    function forecast(entries, { today, budget, spent = 0 }) {
        const queue = build(entries, { today, budget, spent });
        return Array.from({ length: 7 }, (_, i) => {
            const date = addDays(today, i), list = i ? [...entries.filter(entry => entry.due === date), ...(i === 1 ? queue.overflow : [])] : queue.today, total = minutes(list);
            return { date, count: list.length, minutes: total, over: total > budget };
        });
    }
    /* Atrasados acima do dobro do limite por 3 dias seguidos: hora da sessão de limpeza. */
    function backlog(days, today, overdueMinutes, budget) {
        const kept = (Array.isArray(days) ? days : []).filter(day => day !== today && day >= addDays(today, -6)), list = overdueMinutes > budget * 2 ? [...kept, today] : [];
        return { days: list, alert: [0, 1, 2].every(back => list.includes(addDays(today, -back))) };
    }
    const friday = today => { const day = new Date(`${today}T12:00:00`).getDay(); return addDays(today, (5 - day + 7) % 7); };
    /* Nota dada fica gravada: dá para desfazer só nos primeiros segundos (clique errado). */
    const UNDO_MS = 10000;
    function lastGrade(item) {
        const entry = [...(item?.historicoRevisoes || [])].reverse().find(row => ANSWERS.includes(row.acao));
        return entry ? { answer: entry.acao, at: Number(entry.em) || 0, next: entry.proximo } : null;
    }
    /* Já tem nota e a próxima data ainda não chegou: a revisão abre só para ler. */
    const locked = (item, due, today) => Boolean(lastGrade(item) && due && due > today);
    /* Questões do banco: a nota sai do acerto. */
    const gradeOf = (right, total) => !total || right <= 0 ? 'esqueci' : right >= total ? 'facil' : 'esforco';
    /* ---------- agenda de revisão: dias da semana e minutos de cada um ---------- */
    // 0 = domingo … 6 = sábado. Dia com 0 min: não tem revisão.
    const WEEKDAYS = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
    const weekday = iso => new Date(`${iso}T12:00:00`).getDay();
    const dayMinutes = value => { const n = Math.round(Number(value)); return n > 0 ? Math.min(240, Math.max(5, n)) : 0; };
    /* Sem agenda salva: todo dia com o limite de sempre (como antes). */
    function agenda(raw, fallback) {
        const base = limit(fallback), dias = raw && typeof raw === 'object' ? raw.dias : null;
        return Array.from({ length: 7 }, (_, d) => dias && dias[d] !== undefined && dias[d] !== null && dias[d] !== '' ? dayMinutes(dias[d]) : base);
    }
    /* Minutos de um dia: a exceção daquele dia (proposta aceita) vale mais que a semana. */
    function dayLimit(iso, week, extra = {}) {
        if (extra && Object.prototype.hasOwnProperty.call(extra, iso)) return Math.max(0, Math.min(240, Math.round(Number(extra[iso]) || 0)));
        return week[weekday(iso)] || 0;
    }
    /* Próximo dia com revisão a partir de "iso" (ele mesmo conta se inclusive). Até 4 semanas; sem nenhum dia marcado, null. */
    function nextDay(iso, week, extra = {}, inclusive = true) {
        for (let i = inclusive ? 0 : 1; i <= 28; i++) { const date = addDays(iso, i); if (dayLimit(date, week, extra) > 0) return date; }
        return null;
    }
    /* Onde cada revisão cai de verdade: nunca antes de hoje, nunca num dia sem revisão.
       Com "fit", respeita os minutos de cada dia: o que não couber vai para o próximo dia marcado.
       Datas escolhidas à mão (manual) ficam onde estão e ocupam o dia primeiro. */
    function place(entries, { today, week, extra = {}, spent = 0, fit = true } = {}) {
        const dates = new Map(), load = {}, add = (date, entry) => { dates.set(entry.key, date); load[date] = (load[date] || 0) + minutes([entry]); };
        const used = date => (load[date] || 0) + (date === today ? Math.max(0, spent) : 0);
        for (const entry of entries) if (entry.manual && entry.due) add(entry.due < today ? today : entry.due, entry);
        // Conteúdos primeiro, depois erros, depois flashcards (que se ajeitam sozinhos).
        const rank = entry => entry.kind === 'review' ? 0 : entry.kind === 'error' ? 1 : 2;
        for (const entry of order(entries.filter(entry => !entry.manual && entry.due)).sort((a, b) => rank(a) - rank(b))) {
            const start = entry.due < today ? today : entry.due;
            let date = nextDay(start, week, extra, true);
            if (!date) { add(start, entry); continue; }
            if (fit) for (let guard = 0; guard < 120; guard++) {
                const cap = dayLimit(date, week, extra), empty = used(date) === 0 || (date === today && !load[date] && used(date) < cap);
                if (used(date) + minutes([entry]) <= cap || empty) break;
                const after = nextDay(date, week, extra, false);
                if (!after) break;
                date = after;
            }
            add(date, entry);
        }
        return { dates, load };
    }
    /* Próximos dias como vão ficar (o excesso já empurrado). Com fit:false, como estão marcados. */
    function week7(entries, { today, week, extra = {}, spent = 0, days = 7, fit = true } = {}) {
        const { dates, load } = place(entries, { today, week, extra, spent, fit }), all = [...dates.values()];
        return Array.from({ length: days }, (_, i) => {
            const date = addDays(today, i), cap = dayLimit(date, week, extra), total = load[date] || 0;
            return { date, minutes: total, limit: cap, off: cap === 0, over: cap > 0 && total > cap, count: all.filter(value => value === date).length };
        });
    }
    /* "Redistribuir": novas datas só das revisões automáticas, cabendo nos minutos de cada dia. Nada é apagado. */
    function redistribute(entries, options) {
        const { dates } = place(entries, { ...options, fit: true });
        return entries.filter(entry => entry.kind === 'review' && !entry.manual && entry.due && dates.get(entry.key) && dates.get(entry.key) !== (entry.due < options.today ? options.today : entry.due)).map(entry => ({ id: entry.id, from: entry.due, to: dates.get(entry.key) }));
    }
    /* Proposta da IA para as próximas 2 semanas: só remarca, nunca apaga; datas à mão não mudam.
       raw = { dias: [{ data, minutos, ids: [...] }] }. Devolve as mudanças válidas e os minutos de cada dia. */
    function proposal(raw, items, { today, days = 14 } = {}) {
        const last = addDays(today, days - 1), byId = new Map(items.map(item => [String(item.id), item])), changes = [], extra = {}, seen = new Set();
        for (const day of Array.isArray(raw?.dias) ? raw.dias : []) {
            const date = String(day?.data || '');
            if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || date < today || date > last) continue;
            if (day.minutos !== undefined && day.minutos !== null) extra[date] = Math.max(0, Math.min(240, Math.round(Number(day.minutos) || 0)));
            if (extra[date] === 0) continue; // dia sem revisão não recebe assunto
            for (const id of Array.isArray(day.ids) ? day.ids : []) {
                const item = byId.get(String(id));
                if (!item || item.manual || seen.has(String(id))) continue;
                seen.add(String(id));
                if (item.due !== date) changes.push({ id: item.id, from: item.due, to: date });
            }
        }
        return { changes, extra };
    }
    /* Pedido em texto (sem IA): "só 10 min por dia", "sábado sem revisão", "folga no domingo". Devolve minutos por data. */
    const DAY_WORDS = [/domingo/, /segunda/, /ter[çc]a/, /quarta/, /quinta/, /sexta/, /s[áa]bado/];
    function parseRequest(text, dates = []) {
        const t = String(text || '').toLowerCase(), out = {};
        if (!t.trim()) return out;
        const per = t.match(/(\d{1,3})\s*min(?:utos?)?(?:\s*(?:por|ao|cada)\s*dia|\s*\/\s*dia)?/), minutes = per ? Math.max(0, Math.min(240, Number(per[1]))) : null;
        const off = DAY_WORDS.map((re, d) => { const m = t.match(new RegExp(`(?:sem revis[ãa]o|folga|livre|n[ãa]o revis\\w*)[^.;,]{0,14}${re.source}|${re.source}[^.;,]{0,14}(?:sem revis[ãa]o|de folga|livre|n[ãa]o)`)); return m ? d : -1; }).filter(d => d >= 0);
        for (const date of dates) { if (off.includes(weekday(date))) out[date] = 0; else if (minutes !== null) out[date] = minutes; }
        return out;
    }
    return { FIRST_INTERVAL, FORGOT_INTERVAL, LADDER, LEGACY_FIRST, LEGACY_BEFORE, FLASH_MINUTES, UNDO_MS, legacy, lastGrade, locked, gradeOf, MASTER_INTERVAL, ANSWERS, MINUTES, limit, addDays, daysBetween, minutes, next, level, order, mix, build, forecast, backlog, friday, WEEKDAYS, weekday, agenda, dayLimit, nextDay, place, week7, redistribute, proposal, parseRequest };
});
