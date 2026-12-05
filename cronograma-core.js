/* Cronograma: uma semana-modelo aplicada a toda semana, mais as exceções de cada semana. Sem tela.
   studySchedule = { version: 2, template: { blocks }, weeks: { [segunda]: { key, blocks, removed } }, antigo }
   Bloco: { id, day (1 = segunda … 7 = domingo), start 'HH:MM', duration (min), subjectId, type, status }
   Na semana, o bloco que veio do modelo guarda tpl (id no modelo); own = mudado só nesta semana. */
(function (root, factory) {
    const api = factory();
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.KingCronogramaCore = api;
    root.KingScheduleCore = api; // nome antigo, ainda lido por outras telas
})(typeof globalThis !== 'undefined' ? globalThis : this, () => {
    const VERSION = 2;
    const TYPES = { teoria: 'Teoria', questoes: 'Questões', revisao: 'Revisão', redacao: 'Redação', simulado: 'Simulado' };
    const DAYS = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];
    const pad = value => String(value).padStart(2, '0');
    const iso = date => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    const fromIso = value => { const [y, m, d] = String(value || '').split('-').map(Number); return new Date(y, m - 1, d, 12, 0, 0, 0); };
    const monday = value => { const date = value instanceof Date ? new Date(value) : fromIso(value); date.setHours(12, 0, 0, 0); date.setDate(date.getDate() - ((date.getDay() + 6) % 7)); return iso(date); };
    const addDays = (value, days) => { const date = fromIso(value); date.setDate(date.getDate() + Number(days || 0)); return iso(date); };
    const toMinutes = value => { const [h, m] = String(value || '00:00').split(':').map(Number); return Math.max(0, (h || 0) * 60 + (m || 0)); };
    const toClock = total => `${pad(Math.floor(Math.max(0, total) / 60) % 24)}:${pad(Math.max(0, total) % 60)}`;
    const addMinutes = (clock, minutes) => toClock(toMinutes(clock) + Number(minutes || 0));
    const validClock = value => /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value || ''));
    const dateOf = (key, day) => addDays(key, Number(day) - 1);
    const dayOf = date => (fromIso(date).getDay() + 6) % 7 + 1;
    const end = block => toMinutes(block.start) + Number(block.duration || 0);
    const copy = value => JSON.parse(JSON.stringify(value));
    const key = value => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    let seq = 0;
    const uid = prefix => `${prefix}${Date.now().toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

    /* Campos que definem um bloco (o resto é estado da semana: status, resultado, assunto). */
    const SHAPE = ['day', 'start', 'duration', 'subjectId', 'type', 'atividade'];
    function clean(block) {
        const day = Math.min(7, Math.max(1, Math.round(Number(block?.day) || 1)));
        const start = validClock(block?.start) ? block.start : '08:00';
        const duration = Math.min(24 * 60 - toMinutes(start), Math.max(5, Math.round(Number(block?.duration) || 50)));
        // Atividade (academia, escola...): ocupa a grade, mas nunca conta como estudo.
        const atividade = block?.atividade ? String(block.atividade) : '';
        return { day, start, duration, subjectId: atividade ? '' : block?.subjectId ?? '', type: TYPES[block?.type] ? block.type : 'teoria', ...(atividade ? { atividade } : {}) };
    }

    /* ---------- semana-modelo pedida (dez/2026) ---------- */
    const MODELO = [
        [1, '07:30', '10:00', 'Matemática'], [1, '10:30', '13:00', 'Física'],
        [2, '07:30', '10:00', 'Química'], [2, '10:30', '13:00', 'Biologia'],
        [3, '07:30', '10:00', 'Matemática'], [3, '10:30', '13:00', 'Linguagens'], [3, '14:30', '16:00', 'Filo/Socio'],
        [4, '07:30', '10:00', 'Física'], [4, '10:30', '13:00', 'História'], [4, '14:30', '16:00', 'Biologia'],
        [5, '07:30', '10:00', 'Química'], [5, '10:30', '13:00', 'Redação', 'teoria'], [5, '14:30', '16:00', '', 'revisao'],
        [6, '07:30', '09:00', 'Geografia'], [6, '09:15', '10:45', 'Redação', 'redacao'],
    ];
    function defaultTemplate(subjects = []) {
        if (!subjects.length) return [];
        const find = name => subjects.find(s => key(s.subject) === key(name)) || (/filo/.test(key(name)) ? subjects.find(s => /filo/.test(key(s.subject))) : null);
        return MODELO.map(([day, start, stop, name, type = 'teoria'], i) => {
            const subject = name ? find(name) : null;
            if (name && !subject) return null;
            return { id: `m${i + 1}`, day, start, duration: toMinutes(stop) - toMinutes(start), subjectId: subject ? subject.id : '', type, ...(name ? {} : { label: 'Revisões + questões' }) };
        }).filter(Boolean);
    }

    /* ---------- migração: formato antigo (modo adaptativo, horário-base, bloco fixo) para o novo ---------- */
    function migrate(data, today = iso(new Date())) {
        if (!data || typeof data !== 'object') return 0;
        const old = data.studySchedule && typeof data.studySchedule === 'object' ? data.studySchedule : {};
        if (old.version === VERSION && old.template && old.weeks) {
            // Conta nova: a semana-modelo nasce assim que as matérias existirem (uma vez só; apagar tudo depois é escolha do usuário).
            if (old.template.seeded || (old.template.blocks || []).length || !(data.cycleItems || []).length) return 0;
            old.template.blocks = defaultTemplate(data.cycleItems);
            old.template.seeded = true;
            return 1;
        }
        const now = monday(today), antigo = { ...(old.antigo || {}) };
        const schedule = { version: VERSION, template: { blocks: [] }, weeks: {}, suggestions: Array.isArray(old.suggestions) ? old.suggestions : [] };
        // O que era do modo antigo fica guardado em "antigo": nada é apagado.
        const settings = old.settings && typeof old.settings === 'object' ? old.settings : null;
        if (settings) antigo.settings = settings;
        if (settings?.subjectWeights) schedule.settings = { subjectWeights: settings.subjectWeights };
        for (const field of ['viewMode', 'plannerRules', 'preferences']) if (old[field] !== undefined) antigo[field] = old[field];
        for (const [weekKey, week] of Object.entries(old.weeks && typeof old.weeks === 'object' ? old.weeks : {})) {
            const blocks = Array.isArray(week?.blocks) ? week.blocks : [];
            if (weekKey < now) { schedule.weeks[weekKey] = { ...week, key: weekKey, blocks: blocks.map(b => ({ ...b, own: true })), removed: [] }; continue; }
            // Semana atual e futuras: o que já foi feito continua; o resto vai para "antigo" e o modelo entra.
            const done = blocks.filter(b => ['completed', 'running'].includes(b.status) || b.registered || b.result);
            const pending = blocks.filter(b => !done.includes(b));
            if (pending.length) (antigo.weeks ||= {})[weekKey] = pending;
            schedule.weeks[weekKey] = { ...week, key: weekKey, blocks: done.map(b => ({ ...b, own: true })), removed: [] };
        }
        schedule.template.blocks = defaultTemplate(data.cycleItems || []);
        if (schedule.template.blocks.length) schedule.template.seeded = true;
        if (Object.keys(antigo).length) schedule.antigo = antigo;
        data.studySchedule = schedule;
        return 1;
    }

    /* ---------- semana: modelo + exceções ---------- */
    // Semanas passadas ficam como estavam; da atual em diante o modelo é aplicado a cada leitura.
    function week(schedule, weekKey, today = iso(new Date())) {
        schedule.weeks ||= {};
        const current = monday(today);
        let target = schedule.weeks[weekKey];
        if (weekKey < current) return target || { key: weekKey, blocks: [], removed: [] };
        target ||= schedule.weeks[weekKey] = { key: weekKey, blocks: [], removed: [] };
        target.blocks ||= []; target.removed ||= [];
        const template = schedule.template?.blocks || [];
        const byTpl = new Map(target.blocks.filter(b => b.tpl).map(b => [String(b.tpl), b]));
        const locked = b => b.own || b.status === 'completed' || b.status === 'running' || b.registered;
        for (const t of template) {
            if (target.removed.includes(String(t.id))) continue;
            const mine = byTpl.get(String(t.id));
            if (!mine) target.blocks.push({ id: `${weekKey}-${t.id}`, tpl: String(t.id), ...clean(t), ...(t.label ? { label: t.label } : {}), status: 'pending' });
            else if (!locked(mine)) { delete mine.atividade; Object.assign(mine, clean(t)); if (t.label) mine.label = t.label; else delete mine.label; }
        }
        const alive = new Set(template.map(t => String(t.id)));
        target.blocks = target.blocks.filter(b => !b.tpl || alive.has(String(b.tpl)) || locked(b));
        target.blocks.sort((a, b) => a.day - b.day || toMinutes(a.start) - toMinutes(b.start));
        return target;
    }
    const findBlock = (schedule, weekKey, id, today) => week(schedule, weekKey, today).blocks.find(b => String(b.id) === String(id));

    /* ---------- operações (escopo 'semana' = só esta semana, 'todas' = semana-modelo) ---------- */
    function edit(schedule, { weekKey, id, changes = {}, scope = 'semana', today }) {
        const target = week(schedule, weekKey, today), block = target.blocks.find(b => String(b.id) === String(id));
        if (!block) return { ok: false, message: 'Bloco não encontrado.' };
        const next = clean({ ...block, ...changes });
        if (!next.atividade) delete block.atividade;
        if (scope === 'todas') {
            const tpl = block.tpl && schedule.template.blocks.find(t => String(t.id) === String(block.tpl));
            if (tpl) { delete tpl.atividade; Object.assign(tpl, next); }
            else { const fresh = { id: uid('m'), ...next }; schedule.template.blocks.push(fresh); block.tpl = fresh.id; }
            if (block.own && block.status === 'pending') delete block.own;
            Object.assign(block, next);
            if (changes.label !== undefined && tpl) tpl.label = changes.label;
        } else { Object.assign(block, next, { own: true }); }
        if (changes.label !== undefined) block.label = changes.label;
        week(schedule, weekKey, today);
        return { ok: true, block };
    }
    function move(schedule, { weekKey, id, day, start, scope = 'semana', today }) { return edit(schedule, { weekKey, id, changes: { day, start }, scope, today }); }
    function add(schedule, { weekKey, block, scope = 'semana', today }) {
        const shape = { ...clean(block), ...(block.label ? { label: String(block.label).slice(0, 40) } : {}) };
        if (scope === 'todas') { const t = { id: uid('m'), ...shape }; schedule.template.blocks.push(t); return { ok: true, block: findBlock(schedule, weekKey, `${weekKey}-${t.id}`, today) }; }
        const fresh = { id: uid('b'), ...shape, own: true, status: 'pending' };
        week(schedule, weekKey, today).blocks.push(fresh);
        week(schedule, weekKey, today);
        return { ok: true, block: fresh };
    }
    function remove(schedule, { weekKey, id, scope = 'semana', today }) {
        const target = week(schedule, weekKey, today), block = target.blocks.find(b => String(b.id) === String(id));
        if (!block) return { ok: false, message: 'Bloco não encontrado.' };
        if (scope === 'todas' && block.tpl) schedule.template.blocks = schedule.template.blocks.filter(t => String(t.id) !== String(block.tpl));
        else if (block.tpl) target.removed.push(String(block.tpl));
        target.blocks = target.blocks.filter(b => b !== block);
        week(schedule, weekKey, today);
        return { ok: true };
    }
    // Troca a matéria de todos os blocos de uma matéria (na semana ou no modelo).
    function swapSubject(schedule, { weekKey, from, to, scope = 'semana', today }) {
        const target = week(schedule, weekKey, today);
        const hits = target.blocks.filter(b => String(b.subjectId) === String(from) && b.status !== 'completed');
        if (!hits.length) return { ok: false, message: 'Essa matéria não tem blocos nesta semana.' };
        for (const b of hits) edit(schedule, { weekKey, id: b.id, changes: { subjectId: to }, scope, today });
        if (scope === 'todas') for (const t of schedule.template.blocks) if (String(t.subjectId) === String(from)) t.subjectId = to;
        week(schedule, weekKey, today);
        return { ok: true, count: hits.length };
    }
    // Copia os blocos de uma semana para outra (ou para o modelo, com escopo 'todas').
    function copyWeek(schedule, { from, to, scope = 'semana', today }) {
        const source = week(schedule, from, today).blocks.map(b => ({ ...clean(b), ...(b.label ? { label: b.label } : {}) }));
        if (scope === 'todas') { schedule.template.blocks = source.map(b => ({ id: uid('m'), ...b })); week(schedule, to, today); return { ok: true, count: source.length }; }
        const target = week(schedule, to, today), keep = target.blocks.filter(b => b.status === 'completed' || b.registered);
        target.removed = [...new Set([...target.removed, ...schedule.template.blocks.map(t => String(t.id))])];
        target.blocks = [...keep, ...source.map(b => ({ id: uid('b'), ...b, own: true, status: 'pending' }))];
        return { ok: true, count: source.length };
    }
    // Volta a semana para a semana-modelo (o que já foi feito continua). Com escopo 'todas', todas as semanas daqui para frente.
    function applyTemplate(schedule, { weekKey, scope = 'semana', today = iso(new Date()) }) {
        const keys = scope === 'todas' ? Object.keys(schedule.weeks || {}).filter(k => k >= monday(today)) : [weekKey];
        if (!keys.includes(weekKey)) keys.push(weekKey);
        for (const k of keys) {
            const target = week(schedule, k, today);
            target.removed = [];
            target.blocks = target.blocks.filter(b => b.status === 'completed' || b.registered || b.status === 'running');
            target.blocks.forEach(b => { if (b.tpl) b.own = true; });
            week(schedule, k, today);
        }
        return { ok: true, count: keys.length };
    }
    function setStatus(schedule, { weekKey, id, status, today }) {
        const block = findBlock(schedule, weekKey, id, today);
        if (!block) return { ok: false };
        block.status = status;
        return { ok: true, block };
    }

    /* ---------- conferência ---------- */
    function validate(blocks, subjects = []) {
        const overlaps = [], sunday = blocks.filter(b => Number(b.day) === 7 && !b.atividade), late = blocks.filter(b => end(b) > 24 * 60);
        for (let d = 1; d <= 7; d++) {
            const day = blocks.filter(b => Number(b.day) === d).sort((a, b) => toMinutes(a.start) - toMinutes(b.start));
            for (let i = 1; i < day.length; i++) for (let j = 0; j < i; j++) if (toMinutes(day[i].start) < end(day[j])) overlaps.push([day[j], day[i]]);
        }
        const used = new Set(blocks.filter(b => !b.atividade).map(b => String(b.subjectId)));
        const missing = subjects.filter(s => !used.has(String(s.id)));
        return { ok: !overlaps.length && !sunday.length && !late.length, overlaps, sunday, late, missing };
    }
    function minutesBySubject(blocks) {
        const out = {};
        for (const b of blocks) if (b.status !== 'skipped' && !b.atividade) out[b.subjectId] = (out[b.subjectId] || 0) + Number(b.duration || 0);
        return out;
    }
    // Blocos que mudaram entre duas listas (para destacar na prévia).
    function diff(before, after) {
        const sig = b => SHAPE.map(f => String(b[f])).join('|');
        const old = new Map(before.map(b => [String(b.tpl || b.id), sig(b)]));
        const changed = new Set(after.filter(b => old.get(String(b.tpl || b.id)) !== sig(b)).map(b => String(b.id)));
        const now = new Set(after.map(b => String(b.tpl || b.id)));
        const gone = before.filter(b => !now.has(String(b.tpl || b.id)));
        return { changed, gone };
    }

    return { VERSION, TYPES, DAYS, MODELO, iso, fromIso, monday, addDays, toMinutes, toClock, addMinutes, validClock, dateOf, dayOf, end, copy, clean,
        defaultTemplate, migrate, week, findBlock, edit, move, add, remove, swapSubject, copyWeek, applyTemplate, setStatus, validate, minutesBySubject, diff };
});
