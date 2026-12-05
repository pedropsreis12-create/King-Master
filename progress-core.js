/* XP, níveis, recordes e conquistas. Tudo sai dos registros; nada vem de tempo de cronômetro. */
(function (root, factory) { const api = factory(); if (typeof module !== 'undefined' && module.exports) module.exports = api; root.KingProgressCore = api; })(typeof globalThis !== 'undefined' ? globalThis : this, () => {
    const XP = { questao: 10, erro: 5, superado: 30, revisao: 15, fila: 30, conteudo: 200, simulado: 300, desafio: 1 };
    const LABELS = { questao: 'Questões certas', erro: 'Erros registrados', superado: 'Erros superados', revisao: 'Revisões', fila: 'Filas zeradas', conteudo: 'Conteúdos concluídos', simulado: 'Simulados completos', desafio: 'Acertos no Desafio relâmpago' };
    const list = value => Array.isArray(value) ? value : [];
    const num = value => Math.max(0, Number(value) || 0);
    function counts(data, isDone, won = item => item.status === 'dominado') {
        const reviews = [...list(data.revisoesItems), ...list(data.cadernoErrosItems)].reduce((n, item) => n + list(item.historicoRevisoes).length, 0);
        return {
            questao: list(data.historyItems).reduce((n, item) => n + (item.atividade === 'simulado' ? 0 : num(item.acertos)), 0),
            erro: list(data.cadernoErrosItems).length, superado: list(data.cadernoErrosItems).filter(won).length, revisao: reviews, fila: list(data.queueClears).length,
            conteudo: list(data.cycleItems).reduce((n, s) => n + list(s.topicos).filter(isDone).length, 0),
            simulado: list(data.simuladosItems).length,
            desafio: list(data.flashcards?.challenges).reduce((n, c) => n + num(c.right), 0)
        };
    }
    function total(count) { return Object.keys(XP).reduce((n, key) => n + XP[key] * num(count[key]), 0); }
    /* Níveis alcançáveis: o 2 sai com 300 XP, o 10 com 13.500, o 30 com 130.500. */
    const floor = level => 150 * level * (level - 1);
    function level(xp) { let n = 1; while (floor(n + 1) <= xp) n++; return { level: n, start: floor(n), next: floor(n + 1), pct: Math.round((xp - floor(n)) / (floor(n + 1) - floor(n)) * 100) }; }
    const add = (iso, days) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };
    const monday = iso => add(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7));
    function window_(entries, from, to) {
        const inside = entries.filter(e => e.date >= from && e.date < to);
        const q = inside.reduce((n, e) => n + e.questions, 0), h = inside.reduce((n, e) => n + e.hits, 0);
        return { seconds: inside.reduce((n, e) => n + e.seconds, 0), questions: q, hits: h, pct: q ? Math.round(h / q * 100) : null, days: new Set(inside.filter(e => e.seconds > 0 || e.questions > 0).map(e => e.date)).size };
    }
    /* Compara com o mesmo pedaço da semana passada, para ser justo na segunda-feira. */
    function week(entries, today) {
        const start = monday(today), elapsed = Math.round((new Date(`${today}T12:00:00Z`) - new Date(`${start}T12:00:00Z`)) / 86400000) + 1;
        const now = window_(entries, start, add(start, 7)), before = window_(entries, add(start, -7), add(start, -7 + elapsed));
        const arrow = (a, b) => a === null || b === null ? '' : a > b ? 'up' : a < b ? 'down' : 'same';
        return { now, before, arrows: { seconds: arrow(now.seconds, before.seconds), questions: arrow(now.questions, before.questions), pct: arrow(now.pct, before.pct), days: arrow(now.days, before.days) } };
    }
    function months(entries, today, n = 6) {
        const out = [], d = new Date(`${today.slice(0, 7)}-15T12:00:00Z`);
        for (let i = n - 1; i >= 0; i--) { const m = new Date(d); m.setUTCMonth(m.getUTCMonth() - i); const key = m.toISOString().slice(0, 7), w = window_(entries, `${key}-01`, `${key}-99`); out.push({ key, ...w }); }
        return out;
    }
    function records(entries) {
        const days = {}, weeks = {};
        for (const e of entries) { const d = days[e.date] ||= { s: 0, q: 0 }; d.s += e.seconds; d.q += e.questions; const w = monday(e.date); weeks[w] = (weeks[w] || 0) + e.seconds; }
        const best = (obj, pick) => Object.entries(obj).reduce((b, [date, v]) => pick(v) > b.value ? { date, value: pick(v) } : b, { date: '', value: 0 });
        return { dayTime: best(days, v => v.s), dayQuestions: best(days, v => v.q), weekTime: best(weeks, v => v) };
    }
    function consecutive(dates) {
        const sorted = [...new Set(dates)].sort(); let best = 0, run = 0, last = '';
        for (const date of sorted) { run = last && add(last, 1) === date ? run + 1 : 1; best = Math.max(best, run); last = date; }
        return best;
    }
    function achievements({ count, questions, clears, essay }) {
        const run = consecutive(clears);
        return [
            { id: 'conteudo', name: 'Primeiro conteúdo concluído', now: Math.min(1, count.conteudo), goal: 1 },
            { id: 'cem', name: '100 questões', now: Math.min(100, questions), goal: 100 },
            { id: 'fila7', name: 'Fila zerada por 7 dias seguidos', now: Math.min(7, run), goal: 7 },
            { id: 'redacao', name: 'Redação acima de 800', now: essay > 800 ? 1 : 0, goal: 1 },
            { id: 'conteudos20', name: '20 conteúdos concluídos', now: Math.min(20, count.conteudo), goal: 20 },
            { id: 'mil', name: '1.000 questões', now: Math.min(1000, questions), goal: 1000 },
            { id: 'simulado', name: 'Primeiro simulado completo', now: Math.min(1, count.simulado), goal: 1 }
        ].map(a => ({ ...a, done: a.now >= a.goal }));
    }
    /* Ritmo até a prova: quando o checklist termina se o passo das últimas 4 semanas continuar. */
    function pace({ done, total, recent, days }) {
        const perDay = recent / 28, left = Math.max(0, total - done);
        return { needPerWeek: days > 0 ? Math.round(left / days * 7 * 10) / 10 : left, perWeek: Math.round(perDay * 70) / 10, projected: Math.min(total, Math.round(done + perDay * Math.max(0, days))), onTrack: left === 0 || (days > 0 && perDay * days >= left) };
    }
    return { XP, LABELS, counts, total, level, floor, week, months, records, achievements, consecutive, pace, monday, add, range: window_ };
});
