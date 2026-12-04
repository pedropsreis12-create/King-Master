/* Correção única (dez/2026): matérias com conteúdos demais (ex.: Matemática com 282 em vez de 23),
   porque assuntos e importações antigas viraram conteúdos. Sem tela; quem chama faz o backup antes.
   - Cada matéria fica com exatamente os conteúdos do checklist, na ordem, cada um com seus assuntos.
   - Sobra com nome de assunto vira esse assunto dentro do conteúdo certo (o feito continua feito);
     sessões, revisões e questões ligadas a ela passam para o conteúdo e o assunto. Nada do histórico é apagado.
   - Sobra com nome de conteúdo, ou repetida, vira uma só.
   - O que não bater com nada vai para a matéria em paraConferir, para o aluno decidir. */
(function (root, factory) {
    const api = factory(root);
    if (typeof module !== 'undefined' && module.exports) module.exports = api;
    root.KingLimpezaConteudos = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, root => {
    const VERSAO = 1;
    const C = () => root.KingChecklistCore;
    const norm = value => C().key(value).replace(/[^a-z0-9]+/g, ' ').trim();
    const mesmo = (a, b) => String(a) === String(b);

    function walk(node, visit) { if (!node || typeof node !== 'object') return; if (!Array.isArray(node)) visit(node); for (const child of Object.values(node)) walk(child, visit); }
    // Tempo e questões ligados a um conteúdo antigo (para o resumo e a lista Para conferir).
    function uso(data, id) {
        let segundos = 0, registros = 0;
        for (const item of data.historyItems || []) if (mesmo(item.topicId, id)) { segundos += Number(item.tempoSegundos) || 0; registros++; }
        return { segundos, registros };
    }
    const feito = topico => topico?.concluido === true || C().level(topico) === 3 || (Array.isArray(topico?.itens) && topico.itens.length > 0 && topico.itens.every(item => item.feito === true || item.marca === true));

    /* Precisa da correção? (alguma matéria do checklist com conteúdo fora dele, ou conteúdo repetido) */
    function precisa(data) {
        if (!data || !Array.isArray(data.cycleItems) || data.limpezaConteudos?.versao >= VERSAO) return false;
        const prontos = new Map(C().list().map(entry => [entry.key, new Set(entry.contents.map(content => content.base))]));
        return data.cycleItems.some(materia => {
            const bases = prontos.get(materia.base);
            if (!bases) return false;
            const vistos = new Set();
            return (materia.topicos || []).some(topico => !bases.has(topico?.base) || vistos.has(topico.base) || !vistos.add(topico.base));
        });
    }

    /* Aplica no próprio objeto e devolve o resumo. */
    function aplicar(data, agora = Date.now()) {
        const core = C(), prontos = core.list(), mapa = new Map(), resumo = { materias: [], movidos: 0, juntados: 0, conferir: 0, antes: 0, depois: 0 };
        for (const materia of data.cycleItems || []) {
            const entry = prontos.find(item => item.key === materia.base);
            if (!entry) continue;
            const antes = (materia.topicos || []).length, linha = { materia: materia.subject, antes, movidos: 0, juntados: 0, conferir: 0 };
            const porBase = new Map(), sobras = [];
            for (const topico of (materia.topicos || []).filter(t => t && typeof t === 'object')) {
                const content = entry.contents.find(c => c.base === topico.base);
                if (!content) { sobras.push(topico); continue; }
                const dono = porBase.get(content.base);
                if (!dono) { porBase.set(content.base, topico); continue; }
                // O mesmo conteúdo duas vezes: junta no primeiro.
                core.absorb(dono, topico); mapa.set(String(topico.id), { topicId: dono.id }); linha.juntados++;
            }
            const topicos = entry.contents.map(content => {
                const topico = porBase.get(content.base) || { id: content.base, concluido: false };
                Object.assign(topico, { nome: content.name, base: content.base });
                porBase.set(content.base, topico);
                return topico;
            });
            // Índices por nome: conteúdos e assuntos desta matéria.
            const porConteudo = new Map(entry.contents.map(content => [norm(content.name), porBase.get(content.base)]));
            const assuntos = entry.contents.flatMap(content => content.items.map(item => ({ topico: porBase.get(content.base), item, chave: norm(item.nome) })));
            const conferir = [...(Array.isArray(materia.paraConferir) ? materia.paraConferir : [])];
            for (const sobra of sobras) {
                const chave = norm(sobra.nome);
                const conteudo = chave && porConteudo.get(chave);
                if (conteudo) { core.absorb(conteudo, sobra); mapa.set(String(sobra.id), { topicId: conteudo.id }); linha.juntados++; continue; }
                let achados = assuntos.filter(a => a.chave === chave);
                if (!achados.length && chave.length >= 6) achados = assuntos.filter(a => a.chave.length >= 6 && (a.chave.includes(chave) || chave.includes(a.chave)));
                let alvos = new Set(achados.map(a => `${a.topico.id}|${a.item.id}`));
                // "Conteúdo - Assunto" (ou "Conteúdo: Assunto"): o nome do conteúdo desfaz a dúvida entre assuntos iguais.
                const partes = alvos.size === 1 ? null : String(sobra.nome || '').split(/\s+[-–—:>|\/]\s+|:\s*/).map(norm).filter(Boolean);
                if (partes?.length >= 2) {
                    const dono = porConteudo.get(partes[0]), resto = partes.slice(1).join(' ');
                    const dentro = dono ? assuntos.filter(a => a.topico === dono && a.chave === resto) : [];
                    if (dentro.length === 1) { achados = dentro; alvos = new Set([`${dono.id}|${dentro[0].item.id}`]); }
                    else if (dono && !resto) { core.absorb(dono, sobra); mapa.set(String(sobra.id), { topicId: dono.id }); linha.juntados++; continue; }
                }
                if (chave && alvos.size === 1) {
                    const { topico, item } = achados[0], seus = sobra.itens;
                    core.absorb(topico, { ...sobra, itens: [] });
                    // Os assuntos do aluno que estavam dentro da sobra ficam como assuntos dele neste conteúdo.
                    for (const extra of Array.isArray(seus) ? seus : []) if (extra?.nome && !core.items(topico).some(i => norm(i.nome) === norm(extra.nome))) (topico.itens ||= []).push({ ...extra, id: extra.id || `a-${sobra.id}-${norm(extra.nome).slice(0, 20)}` });
                    if (feito(sobra) && core.items(topico).find(i => i.id === item.id)?.marca !== false) core.setItem(topico, item.id, { marca: true, feito: true, feitoEm: Number(sobra.feitoEm || sobra.concluidoEm || sobra.ultimoEstudoEm) || agora });
                    mapa.set(String(sobra.id), { topicId: topico.id, itemId: item.id });
                    linha.movidos++;
                    continue;
                }
                const igual = conferir.find(t => norm(t.nome) === chave);
                if (igual) { core.absorb(igual, sobra); mapa.set(String(sobra.id), { topicId: igual.id }); linha.juntados++; continue; }
                conferir.push({ ...sobra, motivo: alvos.size > 1 ? 'parece com mais de um assunto' : 'não bate com nenhum conteúdo nem assunto' });
                linha.conferir++;
            }
            materia.topicos = topicos;
            if (conferir.length) materia.paraConferir = conferir; else delete materia.paraConferir;
            Object.assign(linha, { depois: topicos.length });
            resumo.antes += antes; resumo.depois += topicos.length; resumo.movidos += linha.movidos; resumo.juntados += linha.juntados; resumo.conferir += linha.conferir;
            if (antes !== topicos.length || linha.movidos || linha.juntados || linha.conferir) resumo.materias.push(linha);
        }
        religar(data, mapa);
        data.limpezaConteudos = { versao: VERSAO, feitaEm: agora, resumo };
        return resumo;
    }

    /* Sessões, revisões, erros, questões e tudo o mais que apontava para o conteúdo antigo passam para o novo. */
    function religar(data, mapa) {
        if (!mapa.size) return;
        for (const [campo, parte] of Object.entries(data)) {
            if (campo === 'cycleItems' || campo === 'limpezaConteudos') continue;
            walk(parte, node => {
                if (node.topicId == null || node.topicId === '') return;
                const alvo = mapa.get(String(node.topicId));
                if (!alvo) return;
                node.topicId = typeof node.topicId === 'number' && typeof alvo.topicId === 'number' ? alvo.topicId : alvo.topicId;
                if (alvo.itemId && !node.itemId) node.itemId = alvo.itemId;
            });
        }
    }

    /* Decisões da lista Para conferir. */
    function juntar(data, subjectId, conferirId, topicId, agora = Date.now()) {
        const core = C(), materia = data.cycleItems.find(m => mesmo(m.id, subjectId)), sobra = materia?.paraConferir?.find(t => mesmo(t.id, conferirId)), topico = materia?.topicos?.find(t => mesmo(t.id, topicId));
        if (!sobra || !topico) return false;
        const id = `a-${sobra.id}`;
        core.absorb(topico, { ...sobra, itens: [] });
        if (!core.items(topico).some(i => norm(i.nome) === norm(sobra.nome))) (topico.itens ||= []).push({ id, nome: sobra.nome, ...(feito(sobra) ? { marca: true, feito: true, feitoEm: agora } : {}) });
        const item = core.items(topico).find(i => norm(i.nome) === norm(sobra.nome));
        materia.paraConferir = materia.paraConferir.filter(t => t !== sobra);
        if (!materia.paraConferir.length) delete materia.paraConferir;
        religar(data, new Map([[String(sobra.id), { topicId: topico.id, itemId: item?.id }]]));
        return true;
    }
    // Apagar só tira da lista: o tempo das sessões continua contando na matéria.
    function apagar(data, subjectId, conferirId) {
        const materia = data.cycleItems.find(m => mesmo(m.id, subjectId));
        const antes = materia?.paraConferir?.length || 0;
        if (!antes) return false;
        materia.paraConferir = materia.paraConferir.filter(t => !mesmo(t.id, conferirId));
        if (!materia.paraConferir.length) delete materia.paraConferir;
        for (const item of data.historyItems || []) if (mesmo(item.topicId, conferirId)) item.topicId = '';
        return materia.paraConferir?.length !== antes;
    }
    const pendentes = data => (data.cycleItems || []).flatMap(materia => (materia.paraConferir || []).map(topico => ({ materia, topico, ...uso(data, topico.id) })));

    return { VERSAO, precisa, aplicar, juntar, apagar, pendentes, uso, norm };
});
