/* Registro rápido de erros: regras puras. */
(function (root, factory) { const api = factory(); if (typeof module !== 'undefined' && module.exports) module.exports = api; root.KingErrorQuickCore = api; })(typeof globalThis !== 'undefined' ? globalThis : this, () => {
    const CAUSES = [['conteudo', 'Conteúdo'], ['interpretacao', 'Interpretação'], ['calculo', 'Cálculo'], ['atencao', 'Atenção'], ['estrategia', 'Tempo']];
    const NO_SUBJECT = 'Sem matéria', NO_TOPIC = 'Assunto não informado';
    const key = value => String(value || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    const blank = value => !String(value || '').trim() || [NO_SUBJECT, NO_TOPIC].includes(value);
    const incomplete = item => Boolean(item?.pendente) && (blank(item.respostaCorreta) || blank(item.regra));
    /* Só preenche o que está vazio: o que o aluno escreveu nunca é trocado. */
    function fill(item, hint = {}, subjects = []) {
        const subject = subjects.find(name => key(name) === key(hint.subject));
        const pairs = { materia: subject || '', assunto: hint.topic, questao: hint.question, gatilho: hint.trigger, respostaCorreta: hint.answer };
        const out = {};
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
    return { CAUSES, NO_SUBJECT, NO_TOPIC, incomplete, fill, triggers, key };
});
