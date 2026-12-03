/* Desempenho: períodos, comparações e os assuntos mais fracos. Sem tela. */
(function (root, factory) { const api = factory(); if (typeof module !== 'undefined' && module.exports) module.exports = api; root.KingDesempenhoCore = api; })(typeof globalThis !== 'undefined' ? globalThis : this, () => {
    const PERIODS = { semana: 'Semana', mes: 'Mês', tudo: 'Tudo' }, TYPES = { teoria: 'Teoria', questoes: 'Questões', revisao: 'Revisão' };
    const add = (iso, days) => { const d = new Date(`${iso}T12:00:00Z`); d.setUTCDate(d.getUTCDate() + days); return d.toISOString().slice(0, 10); };
    const gap = (a, b) => Math.round((Date.parse(`${b}T12:00:00Z`) - Date.parse(`${a}T12:00:00Z`)) / 86400000);
    const monday = iso => add(iso, -((new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7));
    const months = (iso, n) => { const d = new Date(`${iso.slice(0, 7)}-01T12:00:00Z`); d.setUTCMonth(d.getUTCMonth() + n); return d.toISOString().slice(0, 10); };
    /* Compara sempre com o mesmo pedaço do período anterior. */
    function range(period, today, first = today) {
        if (period === 'tudo') return { from: first < today ? first : today, to: today, before: null };
        const from = period === 'mes' ? `${today.slice(0, 7)}-01` : monday(today), start = period === 'mes' ? months(today, -1) : add(from, -7), last = add(from, -1), end = add(start, gap(from, today));
        return { from, to: today, end: period === 'mes' ? add(months(today, 1), -1) : add(from, 6), before: { from: start, to: end < last ? end : last } };
    }
    /* entries: { date, subject, topic, topicId, seconds, type, questions, hits } */
    const inside = (entries, r) => r ? entries.filter(e => e.date >= r.from && e.date <= r.to) : [];
    const sum = (list, key) => list.reduce((n, e) => n + (Number(e[key]) || 0), 0);
    const rate = (hits, questions) => questions ? Math.round(hits / questions * 100) : null;
    function group(list, keyOf) {
        const out = {};
        for (const e of list) { const id = keyOf(e); if (!id) continue; const row = out[id] ||= { name: id, seconds: 0, questions: 0, hits: 0 }; row.seconds += e.seconds; row.questions += e.questions; row.hits += e.hits; }
        return Object.values(out).map(row => ({ ...row, pct: rate(row.hits, row.questions) }));
    }
    function studied(entries, r) {
        const now = inside(entries, r), before = inside(entries, r.before), total = sum(now, 'seconds'), old = sum(before, 'seconds'), prev = Object.fromEntries(group(before, e => e.subject).map(x => [x.name, x.seconds]));
        return { seconds: total, before: r.before ? old : null, diff: r.before ? total - old : null, subjects: group(now, e => e.subject).filter(x => x.seconds > 0).sort((a, b) => b.seconds - a.seconds).map(x => ({ ...x, diff: r.before ? x.seconds - (prev[x.name] || 0) : null })), types: Object.keys(TYPES).map(id => ({ id, name: TYPES[id], seconds: sum(now.filter(e => e.type === id), 'seconds') })) };
    }
    /* Colunas: dias na semana e no mês, meses em Tudo (no máximo 12). */
    function columns(entries, r, period) {
        const slots = [];
        if (period === 'tudo') { for (let m = months(r.to, -11); m <= r.to; m = months(m, 1)) if (m >= months(r.from, 0)) slots.push({ key: m.slice(0, 7), from: m, to: add(months(m, 1), -1) }); }
        else for (let d = r.from; d <= r.end; d = add(d, 1)) slots.push({ key: d, from: d, to: d });
        return slots.map(slot => { const list = inside(entries, slot); return { key: slot.key, seconds: sum(list, 'seconds'), future: slot.from > r.to, parts: group(list, e => e.subject).filter(x => x.seconds > 0).sort((a, b) => b.seconds - a.seconds).map(x => ({ subject: x.name, seconds: x.seconds })) }; });
    }
    function right(entries, r) {
        const now = inside(entries, r), before = inside(entries, r.before), q = sum(now, 'questions'), pct = rate(sum(now, 'hits'), q), old = rate(sum(before, 'hits'), sum(before, 'questions'));
        return { questions: q, hits: sum(now, 'hits'), pct, diff: pct === null || old === null ? null : pct - old, subjects: group(now, e => e.subject).filter(x => x.questions).sort((a, b) => b.pct - a.pct), topics: group(now, e => e.topic && `${e.subject}|${e.topic}`).filter(x => x.questions).map(x => ({ ...x, subject: x.name.split('|')[0], name: x.name.split('|').slice(1).join('|') })).sort((a, b) => a.pct - b.pct) };
    }
    /* Acerto por semana, só semanas com questões, até 12. */
    function evolution(entries, today, weeks = 12) {
        const start = add(monday(today), -7 * (weeks - 1)), out = [];
        for (let i = 0; i < weeks; i++) { const from = add(start, i * 7), list = inside(entries, { from, to: add(from, 6) }), q = sum(list, 'questions'); if (q) out.push({ from, questions: q, pct: rate(sum(list, 'hits'), q) }); }
        return out;
    }
    /* Fraqueza = metade o que errou, metade o que esqueceu. */
    function weak(rows, count = 5) {
        return rows.filter(row => row.questions >= 5 || row.memory !== null).map(row => { const miss = row.questions >= 5 ? 100 - row.pct : null, lost = row.memory === null ? null : 100 - row.memory, parts = [miss, lost].filter(x => x !== null); return { ...row, score: Math.round(parts.reduce((a, b) => a + b, 0) / parts.length + (row.flag ? 10 : 0)) }; }).sort((a, b) => b.score - a.score).slice(0, count);
    }
    return { PERIODS, TYPES, add, monday, range, studied, columns, right, evolution, weak, group, inside };
});
