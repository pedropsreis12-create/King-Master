/* Ciclo do erro: registrado → refazer → parecida → confirmação → superado. Sem tela. */
(function (root, factory) { const api = factory(); if (typeof module !== 'undefined' && module.exports) module.exports = api; root.KingErrosCore = api; })(typeof globalThis !== 'undefined' ? globalThis : this, () => {
    const CAUSES = [['conteudo', 'Conteúdo'], ['interpretacao', 'Interpretação'], ['calculo', 'Cálculo'], ['atencao', 'Atenção'], ['estrategia', 'Tempo']];
    const CAUSE = Object.fromEntries(CAUSES), CAUSE_ICON = { conteudo: 'books', interpretacao: 'eye', calculo: 'lightning', atencao: 'warning', estrategia: 'clock' };
    /* etapaRevisao 0, 1 e 2: o que falta fazer. 3 = superado. */
    const STEPS = ['Refazer', 'Parecida', 'Confirmação'], DAYS = [2, 7, 30], MINUTES = 4;
    const NO_SUBJECT = 'Sem matéria', NO_TOPIC = 'Assunto não informado';
    const key = value => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const blank = value => !String(value || '').trim() || [NO_SUBJECT, NO_TOPIC].includes(value);
    const addDays = (iso, days) => { const [y, m, d] = iso.split('-').map(Number), date = new Date(y, m - 1, d + days, 12); return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; };
    const won = item => item.status === 'dominado';
    const column = item => won(item) ? 'superado' : !(item.historicoRevisoes || []).length && !Number(item.etapaRevisao) ? 'novo' : 'recuperando';
    const step = item => won(item) ? 3 : Math.max(0, Math.min(2, Number(item.etapaRevisao) || 0));
    const dots = item => step(item) + 1;
    const due = (items, today) => items.filter(item => !won(item) && (!item.proximaRevisao || item.proximaRevisao <= today)).sort((a, b) => String(a.proximaRevisao || '').localeCompare(String(b.proximaRevisao || '')) || (a.criadoEm || 0) - (b.criadoEm || 0));
    /* Acertou: avança. Errou em qualquer etapa: volta para Refazer. Superado só com duas certas seguidas. */
    function answer(item, right, today, now = Date.now()) {
        const at = step(item), history = [...(item.historicoRevisoes || []), { em: now, resultado: right ? 'remembered' : 'again', etapa: at }].slice(-12);
        const lastRight = (item.historicoRevisoes || []).at(-1)?.resultado === 'remembered';
        let next = right ? at + 1 : 0;
        if (next === 3 && !lastRight) next = 2;
        const done = next === 3;
        return { etapaRevisao: done ? 3 : next, status: done ? 'dominado' : 'aprendendo', proximaRevisao: done ? '' : addDays(today, DAYS[next]), revisoes: (Number(item.revisoes) || 0) + 1, historicoRevisoes: history, ultimaRevisaoEm: now, atualizadoEm: now, dominadoEm: done ? now : null, ...(right ? {} : { recaidas: (Number(item.recaidas) || 0) + 1 }) };
    }
    /* Conta antiga (5 intervalos) vira o ciclo novo sem perder o que já foi revisado. */
    function migrate(item) {
        if (item.ciclo === 1) return item;
        return { ...item, ciclo: 1, etapaRevisao: won(item) ? 3 : Math.min(2, Number(item.etapaRevisao) || 0) };
    }
    /* Só preenche o que está vazio: o que o aluno escreveu nunca é trocado. */
    function fill(item, hint = {}, subjects = []) {
        const subject = subjects.find(name => key(name) === key(hint.subject));
        const pairs = { materia: subject || '', assunto: hint.topic, questao: hint.question, gatilho: hint.trigger, respostaCorreta: hint.answer }, out = {};
        for (const [field, value] of Object.entries(pairs)) if (blank(item[field]) && !blank(value)) out[field] = String(value).trim();
        return out;
    }
    /* Banco de gatilhos: junta os erros pelo gatilho; sem gatilho, pela regra. */
    function triggers(items) {
        const groups = new Map();
        for (const item of items || []) {
            const label = String(item.gatilho || item.regra || '').trim();
            if (!label) continue;
            const id = key(label);
            if (!groups.has(id)) groups.set(id, { label, rules: [], items: [] });
            const group = groups.get(id);
            group.items.push(item);
            if (item.regra && !group.rules.some(rule => key(rule) === key(item.regra))) group.rules.push(item.regra);
        }
        return [...groups.values()].sort((a, b) => b.items.length - a.items.length || a.label.localeCompare(b.label, 'pt-BR'));
    }
    /* Causas dos últimos 7 dias, só as que o aluno marcou. */
    function causes(items, now = Date.now(), days = 7) {
        const recent = (items || []).filter(item => item.causaOk !== false && (item.criadoEm || 0) > now - days * 86400000), total = recent.length;
        const rows = CAUSES.map(([id, label]) => ({ id, label, count: recent.filter(item => item.tipo === id).length })).filter(row => row.count).sort((a, b) => b.count - a.count);
        return { total, rows, top: rows[0] || null };
    }
    const filter = (items, f = {}) => items.filter(item => (!f.materia || item.materia === f.materia) && (!f.causa || (item.tipo === f.causa && item.causaOk !== false)) && (!f.topicId || String(item.topicId || '') === String(f.topicId)));
    /* Questão parecida: mesmo conteúdo, dificuldade próxima, nunca a mesma, inédita primeiro. */
    function similar(pool, item, answered = {}) {
        const level = Number(item.dif) || 2;
        return pool.filter(e => e.id !== item.questaoId).sort((a, b) => Number(Boolean(answered[a.id])) - Number(Boolean(answered[b.id])) || Math.abs((a.dif || 2) - level) - Math.abs((b.dif || 2) - level) || (answered[a.id]?.em || 0) - (answered[b.id]?.em || 0))[0] || null;
    }
    return { CAUSES, CAUSE, CAUSE_ICON, STEPS, DAYS, MINUTES, NO_SUBJECT, NO_TOPIC, key, blank, addDays, won, column, step, dots, due, answer, migrate, fill, triggers, causes, filter, similar };
});
