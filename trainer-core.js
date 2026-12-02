/* Escolha das questões do treino e conta dos resultados. Sem tela. */
(function (root, factory) { const api = factory(); if (typeof module !== 'undefined' && module.exports) module.exports = api; root.KingTrainerCore = api; })(typeof globalThis !== 'undefined' ? globalThis : this, () => {
    const MIX = { 1: 40, 2: 40, 3: 20 };
    function mix(value) {
        const raw = [1, 2, 3].map(level => Math.max(0, Number(value?.[level]) || 0)), sum = raw[0] + raw[1] + raw[2];
        return sum ? Object.fromEntries(raw.map((n, i) => [i + 1, n / sum])) : { 1: .4, 2: .4, 3: .2 };
    }
    function shuffle(list, random = Math.random) {
        const out = [...list];
        for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
        return out;
    }
    /* Nunca repete enquanto houver inédita; depois volta às feitas há mais tempo. */
    function pick(entries, { count = 10, answered = {}, weights = MIX, useMix = true, interleave = false, random = Math.random } = {}) {
        const fresh = shuffle(entries.filter(entry => !answered[entry.id]), random);
        const old = entries.filter(entry => answered[entry.id]).sort((a, b) => (answered[a.id].em || 0) - (answered[b.id].em || 0));
        const total = Math.min(count, entries.length), chosen = [], take = list => { for (const entry of list) if (chosen.length < total && !chosen.includes(entry)) chosen.push(entry); };
        if (useMix) {
            const share = mix(weights), quota = [1, 2, 3].map(level => Math.floor(total * share[level]));
            [1, 2, 3].map(level => [level, total * share[level] - quota[level - 1]]).sort((a, b) => b[1] - a[1]).slice(0, total - quota[0] - quota[1] - quota[2]).forEach(([level]) => quota[level - 1]++);
            [1, 2, 3].forEach(level => take(fresh.filter(entry => Number(entry.dif) === level).slice(0, quota[level - 1])));
        }
        take(fresh); take(old);
        const list = shuffle(chosen, random);
        if (!interleave) return list;
        const groups = new Map();
        for (const entry of list) groups.set(entry.disc, [...(groups.get(entry.disc) || []), entry]);
        const out = [];
        while (out.length < list.length) for (const group of groups.values()) if (group.length) out.push(group.shift());
        return out;
    }
    function summary(answers) {
        const done = answers.filter(answer => answer && !answer.skipped), hits = done.filter(answer => answer.ok).length, topics = {};
        for (const answer of done) { const t = topics[answer.topic || 'Sem conteúdo'] ||= { total: 0, hits: 0 }; t.total++; if (answer.ok) t.hits++; }
        return { total: done.length, hits, pct: done.length ? Math.round(hits / done.length * 100) : 0, seconds: done.reduce((n, a) => n + (a.seconds || 0), 0), topics: Object.entries(topics).map(([name, t]) => ({ name, ...t, pct: Math.round(t.hits / t.total * 100) })).sort((a, b) => a.pct - b.pct) };
    }
    /* Diagnóstico: 4 de 5 libera o tópico. */
    const diagnose = (hits, total) => total > 0 && hits / total >= .8;
    /* Limpa o que a IA leu de uma prova em PDF. */
    function exam(raw) {
        const seen = new Set();
        return (Array.isArray(raw?.questions) ? raw.questions : []).map(q => {
            const choices = (Array.isArray(q?.choices) ? q.choices : []).map(text => String(text || '').replace(/^\s*\(?[a-eA-E][).:]\s+/, '').trim().slice(0, 1200)).filter(Boolean).slice(0, 5);
            const letter = String(q?.answer || '').trim().toUpperCase().slice(0, 1), correct = 'ABCDE'.indexOf(letter);
            return { number: String(q?.number || '').slice(0, 10), stem: String(q?.stem || '').trim().slice(0, 6000), choices, correct: letter && correct < choices.length ? correct : -1, subject: String(q?.subject || '').slice(0, 60), topic: String(q?.topic || '').slice(0, 100), item: String(q?.item || '').slice(0, 100), dif: [1, 2, 3].includes(Number(q?.difficulty)) ? Number(q.difficulty) : 2, figure: q?.needsImage === true };
        }).filter(q => { const key = `${q.number}|${q.stem.slice(0, 80)}`; if (q.stem.length < 15 || q.choices.length < 4 || seen.has(key)) return false; seen.add(key); return true; });
    }
    return { MIX, mix, shuffle, pick, summary, diagnose, exam };
});
