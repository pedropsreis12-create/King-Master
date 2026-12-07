/* Ferramentas da IA para o Cronograma: editar_bloco, mover_bloco, trocar_materia, copiar_semana e aplicar_semana_modelo.
   Sem tela: acha o bloco pedido, simula numa cópia (prévia de antes e depois) e só então aplica no cronograma de verdade.
   Escopo: "esta semana" mexe só na semana; "todas" muda a semana-modelo (vale daqui para frente).
   Modo Flexível: anexar_conteudo ("quinta, Física: Cinemática I") e preencher_semana ("anexa o próximo conteúdo em todos os blocos"). */
(function (root, factory) {
    const api = factory(root.KingCronogramaCore || (typeof require === 'function' ? require('./cronograma-core.js') : null), root);
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.KingCronogramaIa = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, (C, root) => {
    const FLEX_TOOLS = ['anexar_conteudo', 'preencher_semana'];
    const TOOLS = ['editar_bloco', 'mover_bloco', 'trocar_materia', 'copiar_semana', 'aplicar_semana_modelo', ...FLEX_TOOLS];
    const LABELS = { editar_bloco: 'editar bloco do cronograma', mover_bloco: 'mover bloco do cronograma', trocar_materia: 'trocar matéria no cronograma', copiar_semana: 'copiar semana do cronograma', aplicar_semana_modelo: 'aplicar a semana-modelo', anexar_conteudo: 'anexar conteúdo ao bloco', preencher_semana: 'preencher a semana com o checklist' };
    const F = () => root?.KingFlexCore;
    // Assuntos de um conteúdo: os do checklist do site (ou os do próprio conteúdo, nos testes).
    const ctxOf = subjects => ({ subjects, itemsOf: t => root?.KingChecklistCore?.items?.(t) || t.itens || [] });
    const norm = value => String(value ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
    const DAY_WORDS = ['seg', 'ter', 'qua', 'qui', 'sex', 'sab', 'dom'];

    const scope = value => /toda|sempre|modelo|all/.test(norm(value)) ? 'todas' : 'semana';
    function day(value) {
        const n = Number(value);
        if (Number.isInteger(n) && n >= 1 && n <= 7) return n;
        const i = DAY_WORDS.findIndex(w => norm(value).startsWith(w));
        return i < 0 ? 0 : i + 1;
    }
    // "esta", "próxima", "passada" ou uma data YYYY-MM-DD (qualquer dia da semana).
    function weekKey(value, today) {
        const v = norm(value), now = C.monday(today);
        if (!v || /esta|atual|essa/.test(v)) return now;
        if (/proxim|seguinte/.test(v)) return C.addDays(now, 7);
        if (/passad|anterior/.test(v)) return C.addDays(now, -7);
        return /^\d{4}-\d{2}-\d{2}$/.test(v) ? C.monday(v) : '';
    }
    function clock(value) {
        const m = String(value ?? '').trim().match(/^(\d{1,2})(?::|h)?(\d{2})?$/i);
        if (!m) return '';
        const out = `${m[1].padStart(2, '0')}:${m[2] || '00'}`;
        return C.validClock(out) ? out : '';
    }
    // Matéria pelo nome; "revisão" sem matéria vira o bloco de revisões misturadas.
    function subject(name, subjects) {
        const v = norm(name);
        if (!v) return null;
        const exact = subjects.filter(s => norm(s.subject) === v);
        if (exact.length === 1) return exact[0];
        const part = subjects.filter(s => norm(s.subject).includes(v) || v.includes(norm(s.subject)) || (/filo|socio/.test(v) && /filo/.test(norm(s.subject))));
        return part.length === 1 ? part[0] : null;
    }
    const nameOf = (b, subjects) => b.atividade ? `Atividade, não é estudo: ${b.label || (globalThis.KingFlexCore?.ATIVIDADES || []).find(x => x.id === b.atividade)?.nome || 'pessoal'}` : subjects.find(s => String(s.id) === String(b.subjectId))?.subject || b.label || 'Sem matéria';

    // Acha um único bloco pelo dia + início e/ou matéria.
    function locate(schedule, subjects, key, args, today) {
        const list = C.week(schedule, key, today).blocks, d = day(args.dia), at = clock(args.inicio);
        if (!d) return { error: 'Diga o dia do bloco (segunda a domingo).' };
        let hits = list.filter(b => Number(b.day) === d);
        if (at) hits = hits.filter(b => b.start === at);
        if (args.materia) {
            const v = norm(args.materia), s = subject(args.materia, subjects);
            hits = hits.filter(b => (s && String(b.subjectId) === String(s.id)) || (!b.subjectId && /revis|mist/.test(v)));
        }
        if (!hits.length) return { error: `Não achei esse bloco em ${C.DAYS[d - 1].toLowerCase()}.` };
        if (hits.length > 1) return { error: `Há ${hits.length} blocos em ${C.DAYS[d - 1].toLowerCase()}; diga o horário de início.` };
        if (hits[0].status === 'completed') return { error: 'Esse bloco já foi feito e não muda.' };
        return { block: hits[0] };
    }

    /* Aplica uma ferramenta no schedule (muta). Devolve { ok, message, weekKey }. */
    function apply(schedule, subjects, name, args = {}, today = C.iso(new Date())) {
        const key = weekKey(args.semana, today), sc = scope(args.escopo), where = sc === 'todas' ? 'em todas as semanas' : 'só nesta semana';
        if (!key) return { ok: false, message: 'Semana inválida: use "esta", "próxima" ou uma data YYYY-MM-DD.' };
        if (key < C.monday(today) && name !== 'copiar_semana') return { ok: false, message: 'Semanas passadas não mudam.' };
        if (FLEX_TOOLS.includes(name)) return applyFlex(schedule, subjects, name, args, key, today);
        if (name === 'editar_bloco' || name === 'mover_bloco') {
            const found = locate(schedule, subjects, key, args, today);
            if (found.error) return { ok: false, message: found.error };
            const changes = {};
            if (name === 'mover_bloco' || args.novo_dia) { const d = day(args.novo_dia); if (args.novo_dia && !d) return { ok: false, message: 'Novo dia inválido.' }; if (d) changes.day = d; }
            if (args.novo_inicio) { const at = clock(args.novo_inicio); if (!at) return { ok: false, message: 'Novo horário inválido (use HH:MM).' }; changes.start = at; }
            if (name === 'editar_bloco') {
                if (args.duracao !== undefined) { const m = Math.round(Number(args.duracao)); if (!(m >= 15 && m <= 600)) return { ok: false, message: 'A duração deve ficar entre 15 e 600 minutos.' }; changes.duration = m; }
                if (args.nova_materia) { const s = subject(args.nova_materia, subjects); if (!s) return { ok: false, message: `Matéria "${args.nova_materia}" não encontrada.` }; changes.subjectId = s.id; }
                if (args.tipo) { const t = Object.keys(C.TYPES).find(k => norm(C.TYPES[k]) === norm(args.tipo) || k === norm(args.tipo)); if (!t) return { ok: false, message: 'Tipo inválido: teoria, questões, revisão, redação ou simulado.' }; changes.type = t; }
            }
            if (!Object.keys(changes).length) return { ok: false, message: 'Diga o que muda no bloco (horário, dia, duração, matéria ou tipo).' };
            const before = `${nameOf(found.block, subjects)} de ${C.DAYS[found.block.day - 1].toLowerCase()} ${found.block.start}`;
            C.edit(schedule, { weekKey: key, id: found.block.id, changes, scope: sc, today });
            const b = found.block;
            return { ok: true, weekKey: key, message: `${before} → ${C.DAYS[b.day - 1].toLowerCase()} ${b.start}–${C.toClock(C.end(b))}, ${nameOf(b, subjects)} (${where}).` };
        }
        if (name === 'trocar_materia') {
            const from = subject(args.de, subjects), to = subject(args.para, subjects);
            if (!from || !to) return { ok: false, message: 'Matéria não encontrada; use os nomes da lista.' };
            const r = C.swapSubject(schedule, { weekKey: key, from: from.id, to: to.id, scope: sc, today });
            return r.ok ? { ok: true, weekKey: key, message: `${r.count} bloco(s) de ${from.subject} viraram ${to.subject} (${where}).` } : { ok: false, message: r.message };
        }
        if (name === 'copiar_semana') {
            const from = weekKey(args.de || 'esta', today), to = weekKey(args.para || 'próxima', today);
            if (!from || !to) return { ok: false, message: 'Semana inválida.' };
            if (from === to && sc !== 'todas') return { ok: false, message: 'A semana de origem e a de destino são a mesma.' };
            if (to < C.monday(today)) return { ok: false, message: 'Não dá para copiar para uma semana passada.' };
            const r = C.copyWeek(schedule, { from, to, scope: sc, today });
            return { ok: true, weekKey: to, message: sc === 'todas' ? `A semana de ${from} virou a semana-modelo (${r.count} blocos).` : `${r.count} blocos copiados para a semana de ${to}.` };
        }
        if (name === 'aplicar_semana_modelo') {
            C.applyTemplate(schedule, { weekKey: key, scope: sc, today });
            return { ok: true, weekKey: key, message: sc === 'todas' ? 'A semana-modelo voltou a valer em todas as semanas daqui para frente.' : `A semana de ${key} voltou para a semana-modelo.` };
        }
        return { ok: false, message: `Ferramenta desconhecida: ${name}.` };
    }

    /* ---------- modo Flexível: conteúdo nos blocos ---------- */
    function topicOf(subject, name) {
        const v = norm(name), list = subject?.topicos || [];
        const exact = list.filter(t => norm(t.nome) === v);
        if (exact.length === 1) return { topic: exact[0] };
        const part = list.filter(t => norm(t.nome).includes(v) || (v.length > 3 && v.includes(norm(t.nome))));
        if (part.length === 1) return { topic: part[0] };
        return { error: part.length ? `Há mais de um conteúdo parecido em ${subject.subject}: ${part.slice(0, 4).map(t => t.nome).join(', ')}.` : `Não achei o conteúdo "${name}" em ${subject.subject}.` };
    }
    function applyFlex(schedule, subjects, name, args, key, today) {
        const Fx = F();
        if (!Fx || schedule?.mode !== 'flexivel') return { ok: false, message: 'Anexar conteúdo vale no modo Flexível do Cronograma.' };
        const ctx = ctxOf(subjects), w = Fx.week(schedule, key, today);
        if (name === 'preencher_semana') {
            const r = Fx.preencher(schedule, { weekKey: key, today, ctx, aplicar: true });
            if (!r.ok) return r;
            if (!r.itens.length) return { ok: false, message: r.vazios ? 'O checklist não tem mais assuntos pendentes para os blocos vazios.' : 'Todos os blocos de matéria já têm conteúdo.' };
            return { ok: true, weekKey: key, message: `Próximo conteúdo do checklist anexado em ${r.itens.length} bloco(s): ${r.itens.map(x => `${C.DAYS[x.day - 1].toLowerCase()}, ${subjects.find(s => String(s.id) === String(x.subjectId))?.subject || 'matéria'}: ${x.topicNome}`).join('; ')}.` };
        }
        const d = day(args.dia), s = subject(args.materia, subjects);
        if (!d) return { ok: false, message: 'Diga o dia do bloco (segunda a domingo).' };
        if (!s) return { ok: false, message: `Matéria "${args.materia || ''}" não encontrada.` };
        const blocos = w.days[d].filter(x => !Fx.isAtividade(x) && String(x.subjectId) === String(s.id));
        if (!blocos.length) return { ok: false, message: `Não há bloco de ${s.subject} em ${C.DAYS[d - 1].toLowerCase()}.` };
        // Mais de um bloco da matéria no dia: o primeiro sem conteúdo (ou o primeiro).
        const alvo = blocos.find(x => !x.conteudos?.length) || blocos[0];
        let topic, assuntos;
        if (!args.conteudo || /proxim/.test(norm(args.conteudo))) {
            const p = Fx.proximos(s, { ctx, usados: Fx.usadosNaSemana(w, alvo), n: Fx.quantos(alvo.duration) });
            if (!p) return { ok: false, message: `${s.subject} não tem mais assuntos pendentes no checklist.` };
            topic = p.topic; assuntos = p.itens;
        } else {
            const found = topicOf(s, args.conteudo);
            if (found.error) return { ok: false, message: found.error };
            topic = found.topic;
            const itens = ctx.itemsOf(topic) || [];
            if (!itens.length) return { ok: false, message: `O conteúdo ${topic.nome} não tem assuntos no checklist.` };
            const pedidos = (Array.isArray(args.assuntos) ? args.assuntos : []).map(norm).filter(Boolean);
            assuntos = pedidos.length ? itens.filter(i => pedidos.some(p => norm(i.nome) === p || norm(i.nome).includes(p))) : itens.filter(i => !i.feito);
            if (pedidos.length && !assuntos.length) return { ok: false, message: `Não achei esses assuntos em ${topic.nome}.` };
            if (!assuntos.length) assuntos = itens; // tudo feito: anexa para revisar
        }
        const r = Fx.anexar(schedule, { weekKey: key, id: alvo.id, today, conteudos: [{ topicId: String(topic.id), assuntos: assuntos.map(i => String(i.id)) }] });
        if (!r.ok) return r;
        return { ok: true, weekKey: key, message: `${C.DAYS[d - 1]}, ${s.subject}: ${topic.nome} (${assuntos.length} ${assuntos.length === 1 ? 'assunto' : 'assuntos'}) anexado ao bloco.` };
    }

    /* Simula as ações numa cópia: antes/depois da semana afetada, blocos alterados e problemas. */
    function preview(schedule, subjects, actions, today = C.iso(new Date())) {
        const draft = C.copy(schedule || {}), messages = [];
        // Modo Flexível: sem grade de horários; a prévia é a lista do que vai mudar.
        if (actions.some(a => FLEX_TOOLS.includes(a.name))) {
            let key = C.monday(today);
            for (const action of actions) {
                const r = apply(draft, subjects, action.name, action.args, today);
                if (!r.ok) return { ok: false, error: r.message };
                messages.push(r.message); key = r.weekKey || key;
            }
            return { ok: true, flex: true, error: '', weekKey: key, before: [], after: [], changed: new Set(), gone: [], warnings: [], messages, draft };
        }
        let key = C.monday(today);
        const firstKey = actions.map(a => a.name === 'copiar_semana' ? weekKey(a.args?.para || 'próxima', today) : weekKey(a.args?.semana, today)).find(Boolean) || key;
        const before = C.copy(C.week(C.copy(schedule || {}), firstKey, today).blocks);
        for (const action of actions) {
            const r = apply(draft, subjects, action.name, action.args, today);
            if (!r.ok) return { ok: false, error: r.message };
            messages.push(r.message);
            key = r.weekKey || key;
        }
        const old = key === firstKey ? before : C.copy(C.week(C.copy(schedule || {}), key, today).blocks);
        const after = C.week(draft, key, today).blocks;
        const live = list => list.filter(b => b.status !== 'skipped');
        const was = C.validate(live(old), subjects), now = C.validate(live(after), subjects);
        const problems = [];
        if (now.overlaps.length > was.overlaps.length) problems.push(...now.overlaps.map(([a, b]) => `${nameOf(a, subjects)} e ${nameOf(b, subjects)} se sobrepõem na ${C.DAYS[a.day - 1].toLowerCase()} (${a.start}–${C.toClock(C.end(a))} e ${b.start}).`));
        if (now.sunday.length > was.sunday.length) problems.push('O domingo é livre: nenhum bloco pode ir para domingo.');
        if (now.late.length > was.late.length) problems.push('Um bloco passa da meia-noite.');
        const lost = now.missing.filter(s => !was.missing.some(m => String(m.id) === String(s.id)));
        const { changed, gone } = C.diff(old, after);
        return { ok: !problems.length, error: problems.join(' '), weekKey: key, before: old, after, changed, gone, warnings: lost.map(s => `${s.subject} fica sem bloco na semana.`), messages, draft };
    }

    // Resumo do cronograma para o contexto da IA (semana atual).
    function context(schedule, subjects, today = C.iso(new Date())) {
        if (schedule?.mode === 'flexivel' && F()) {
            const key = C.monday(today), w = F().week(C.copy(schedule), key, today), nome = (s, id) => s?.topicos?.find(t => String(t.id) === String(id))?.nome || 'conteúdo';
            return { semana: key, modo: 'flexível', regra: 'Blocos com duração, sem horário. Para pôr conteúdo do checklist num bloco use anexar_conteudo (dia + matéria + conteúdo, ou "próximo"); para todos os blocos vazios use preencher_semana.',
                blocos: [1, 2, 3, 4, 5, 6, 7].flatMap(d => w.days[d].filter(x => !F().isAtividade(x)).map(x => { const s = subjects.find(m => String(m.id) === String(x.subjectId)); return { dia: C.DAYS[d - 1], materia: s?.subject || 'Sem matéria', minutos: x.duration, conteudo: (x.conteudos || []).map(c => `${nome(s, c.topicId)} (${c.assuntos.length})`).join(', ') || undefined }; })) };
        }
        if (!schedule?.template) return null;
        const key = C.monday(today), list = C.week(C.copy(schedule), key, today).blocks;
        return {
            semana: key, regra: 'Dia 1 = segunda … 7 = domingo (domingo é livre). Horários HH:MM. Use escopo "esta semana" ou "todas" (semana-modelo).',
            blocos: list.map(b => ({ dia: C.DAYS[b.day - 1], inicio: b.start, fim: C.toClock(C.end(b)), materia: nameOf(b, subjects), tipo: C.TYPES[b.type] || b.type, feito: b.status === 'completed' || undefined }))
        };
    }

    return { TOOLS, FLEX_TOOLS, LABELS, scope, day, weekKey, clock, subject, locate, apply, preview, context };
});
