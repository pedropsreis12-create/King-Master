/* Questões: filtros, páginas, tempo por questão, listas e prova do ENEM. Sem tela. */
(function (root, factory) { const api = factory(); if (typeof module !== 'undefined' && module.exports) module.exports = api; root.KingQuestoesCore = api; })(typeof globalThis !== 'undefined' ? globalThis : this, () => {
    const TARGET = 180, LIMIT = 240, SITUATIONS = { nao: 'Não resolvidas', errei: 'Erradas', acertei: 'Acertadas', salvas: 'Salvas' };
    const DIF = { 1: 'Fácil', 2: 'Médio', 3: 'Difícil' }, ORDERS = { aleatoria: 'Aleatória', recentes: 'Mais recentes', dificeis: 'Mais difíceis' };
    const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
    function situation(id, bank, kind) {
        const r = bank.respondidas?.[id];
        return kind === 'nao' ? !r : kind === 'errei' ? Boolean(r && !r.ok) : kind === 'acertei' ? Boolean(r?.ok) : kind === 'salvas' ? Boolean(bank.salvas?.[id]) : true;
    }
    /* Inéditas primeiro em qualquer ordem: não repete antes de acabar. */
    /* Um filtro aceita um valor só (formato antigo) ou uma lista: dentro dele as escolhas somam (OU). */
    const many = value => (Array.isArray(value) ? value : value === undefined || value === null || value === '' ? [] : [value]).map(String).filter(Boolean);
    const GROUPS = ['prova', 'ano', 'dif', 'situacao'];
    // Testa uma questão contra os filtros; "skip" deixa um filtro de fora (para contar as opções dele).
    function tester(f, bank, origin, skip) {
        const want = Object.fromEntries(GROUPS.map(g => [g, g === skip ? [] : many(f[g])]));
        return e => (!want.dif.length || want.dif.includes(String(e.dif))) && (!want.ano.length || want.ano.includes(String(e.ano)))
            && (!want.prova.length || want.prova.some(p => p.startsWith('@') ? origin(e) === p.slice(1) : e.prova === p)) && (!want.situacao.length || want.situacao.some(kind => situation(e.id, bank, kind)));
    }
    /* Quantas questões cada opção traria, com os outros filtros valendo. */
    function facets(entries, f, bank, origin = entry => entry.fonte) {
        const out = {};
        for (const g of GROUPS) {
            const c = out[g] = {}, ok = tester(f, bank, origin, g), add = k => { c[k] = (c[k] || 0) + 1; };
            for (const e of entries) {
                if (!ok(e)) continue;
                if (g === 'prova') { add(`@${origin(e)}`); if (e.prova) add(String(e.prova)); }
                else if (g === 'situacao') { for (const kind of Object.keys(SITUATIONS)) if (situation(e.id, bank, kind)) add(kind); }
                else add(String(e[g]));
            }
        }
        return out;
    }
    function list(entries, f, bank, origin = entry => entry.fonte) {
        const out = entries.filter(tester(f, bank, origin));
        const seed = String(f.semente || ''), key = new Map(out.map(e => [e, hash(e.id + seed)])), fresh = e => Number(Boolean(bank.respondidas?.[e.id]));
        const by = { recentes: (a, b) => (b.ano || 0) - (a.ano || 0), dificeis: (a, b) => (b.dif || 0) - (a.dif || 0) }[f.ordem] || (() => 0);
        return out.sort((a, b) => fresh(a) - fresh(b) || by(a, b) || key.get(a) - key.get(b));
    }
    function pages(total, size, page) {
        const last = Math.max(1, Math.ceil(total / size)), at = Math.min(last, Math.max(1, Math.floor(page) || 1));
        const set = [...new Set([1, at - 1, at, at + 1, last])].filter(n => n >= 1 && n <= last).sort((a, b) => a - b), out = [];
        set.forEach((n, i) => { if (i && n - set[i - 1] > 1) out.push(0); out.push(n); });
        return { page: at, last, numbers: out, from: (at - 1) * size, to: Math.min(total, at * size) };
    }
    /* Filtro salvo no formato antigo (um valor em cada) vira listas, sem perder a escolha. */
    function normalize(f = {}) {
        const alvos = Array.isArray(f.alvos) ? f.alvos.filter(a => Array.isArray(a) && a[0]).map(([s, t = '', i = '']) => [String(s), t ? String(t) : '', i ? String(i) : ''])
            : f.subject ? [[String(f.subject), f.topic ? String(f.topic) : '', f.item ? String(f.item) : '']] : [];
        const out = { ...f, alvos, prova: many(f.prova), ano: many(f.ano).sort(), dif: many(f.dif), situacao: many(f.situacao) };
        delete out.subject; delete out.topic; delete out.item;
        return out;
    }
    /* Árvore Matéria → Conteúdo → Assunto. Um alvo marcado vale para tudo abaixo dele.
       tree = { topics: s => [ids], items: (s, t) => [ids] }. */
    const kids = (tree, [s, t]) => !t ? tree.topics(s).map(id => [s, String(id), '']) : tree.items(s, t).map(id => [s, t, String(id)]);
    const depth = a => a[2] ? 3 : a[1] ? 2 : 1;
    const under = (a, b) => depth(a) > depth(b) && a.slice(0, depth(b)).join('|') === b.slice(0, depth(b)).join('|');
    const same = (a, b) => a.join('|') === b.join('|');
    function treeState(alvos, node) {
        if (alvos.some(a => same(a, node) || under(node, a))) return 'on';
        return alvos.some(a => under(a, node)) ? 'mixed' : 'off';
    }
    function compress(alvos, tree) {
        let out = alvos;
        for (const level of [2, 1]) {
            const parents = [...new Map(out.filter(a => depth(a) === level + 1).map(a => { const p = level === 2 ? [a[0], a[1], ''] : [a[0], '', '']; return [p.join('|'), p]; })).values()];
            for (const p of parents) { const list = kids(tree, p); if (list.length && list.every(k => out.some(a => same(a, k)))) out = [...out.filter(a => !under(a, p)), p]; }
        }
        return out;
    }
    function toggleTree(alvos, node, on, tree) {
        node = [String(node[0]), node[1] ? String(node[1]) : '', node[2] ? String(node[2]) : ''];
        let out = alvos.filter(a => !same(a, node) && !under(a, node));
        if (on) return compress([...out, node], tree);
        // Desmarcar um filho de algo marcado: o pai se abre nos irmãos que continuam marcados.
        for (let level = 1; level < depth(node); level++) {
            const parent = level === 1 ? [node[0], '', ''] : [node[0], node[1], ''];
            if (!out.some(a => same(a, parent))) continue;
            out = [...out.filter(a => !same(a, parent)), ...kids(tree, parent)];
        }
        return out.filter(a => !same(a, node));
    }
    /* Anos marcados viram faixas curtas: 2015–2018, 2021. */
    function ranges(years) {
        const list = [...new Set(many(years).map(Number))].sort((a, b) => a - b), out = [];
        for (const y of list) { const last = out[out.length - 1]; if (last && y === last[1] + 1) last[1] = y; else out.push([y, y]); }
        return out.map(([a, b]) => ({ from: a, to: b, label: a === b ? String(a) : `${a}–${b}` }));
    }
    const level = seconds => seconds > LIMIT ? 'late' : seconds > TARGET ? 'warn' : 'ok';
    const clock = seconds => { const s = Math.max(0, Math.floor(seconds || 0)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return h ? `${h}:${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}` : `${m}:${String(s % 60).padStart(2, '0')}`; };
    /* Barras do resultado: altura proporcional, linha dos 3 minutos e o que foi lento e errado. */
    function bars(answers) {
        const rows = answers.map((a, i) => ({ n: i + 1, seconds: a && !a.skipped ? a.seconds || 0 : 0, ok: Boolean(a?.ok), skipped: !a || a.skipped })), top = Math.max(TARGET * 1.2, ...rows.map(r => r.seconds));
        return { line: TARGET / top * 100, rows: rows.map(r => ({ ...r, height: r.seconds / top * 100, hot: !r.skipped && !r.ok && r.seconds > TARGET })) };
    }
    /* Tempo médio por matéria, a partir da última resposta de cada questão. */
    function averages(answered, subjectOf) {
        const out = {};
        for (const [id, r] of Object.entries(answered || {})) if (r.t > 0) { const name = subjectOf(id, r); if (!name) continue; const row = out[name] ||= { total: 0, seconds: 0 }; row.total++; row.seconds += r.t; }
        return Object.entries(out).map(([name, row]) => ({ name, total: row.total, average: Math.round(row.seconds / row.total) })).sort((a, b) => b.average - a.average);
    }
    /* Reparte a quantidade entre os grupos e alterna um de cada. */
    function spread(entries, groupOf, count, pick, shuffle = list => list) {
        const groups = new Map();
        for (const e of entries) { const id = groupOf(e); if (!groups.has(id)) groups.set(id, []); groups.get(id).push(e); }
        const order = shuffle([...groups.values()]), quota = order.map(() => 0);
        for (let left = Math.min(count, entries.length); left > 0;) for (let i = 0; i < order.length && left > 0; i++) if (quota[i] < order[i].length) { quota[i]++; left--; }
        const picked = order.map((group, i) => quota[i] ? pick(group, quota[i]) : []), out = [];
        while (picked.some(group => group.length)) for (const group of picked) if (group.length) out.push(group.shift());
        return out;
    }
    /* Prova do ENEM: o dia é pelo número da questão; a língua estrangeira entra uma vez só. */
    function enem(entries, year, day, language = 'ingles') {
        const out = [];
        for (const e of entries) {
            if (e.fonte !== 'enem') continue;
            const [y, n, lang] = String(e.ref).split('-'), number = Number(n);
            if (Number(y) !== Number(year) || (number <= 90) !== (Number(day) === 1) || (lang && lang !== language)) continue;
            out.push([number, e]);
        }
        return out.sort((a, b) => a[0] - b[0]).map(([, e]) => e);
    }
    const enemSeconds = (year, day) => (Number(year) >= 2017 ? Number(day) === 1 ? 5.5 : 5 : Number(day) === 1 ? 4.5 : 5.5) * 3600;
    const enemYears = entries => [...new Set(entries.filter(e => e.fonte === 'enem').map(e => Number(String(e.ref).split('-')[0])))].sort((a, b) => b - a);
    return { TARGET, LIMIT, SITUATIONS, DIF, ORDERS, situation, list, facets, many, normalize, treeState, toggleTree, compress, ranges, pages, level, clock, bars, averages, spread, enem, enemSeconds, enemYears };
});
