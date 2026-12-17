/* Modo teste: abra o site com ?teste no fim do endereço.
   Tudo o que o site guarda no navegador ganha o prefixo "kmteste:" (e os bancos, "teste-"),
   então os dados reais nunca são lidos nem alterados. A conta e a nuvem ficam desligadas.
   Na primeira visita entra um conjunto de dados falsos para experimentar as telas. */
(() => {
    const ligado = new URLSearchParams(location.search).has('teste');
    window.KING_TESTE = ligado;
    if (!ligado) return;

    const PREFIXO = 'kmteste:';
    const S = Storage.prototype, original = { get: S.getItem, set: S.setItem, remove: S.removeItem, clear: S.clear };
    S.getItem = function (chave) { return original.get.call(this, PREFIXO + chave); };
    S.setItem = function (chave, valor) { return original.set.call(this, PREFIXO + chave, valor); };
    S.removeItem = function (chave) { return original.remove.call(this, PREFIXO + chave); };
    // "Limpar" no modo teste só apaga o que é do teste.
    S.clear = function () { for (const chave of Object.keys(this)) if (chave.startsWith(PREFIXO)) original.remove.call(this, chave); };
    if (window.IDBFactory) {
        const abrir = IDBFactory.prototype.open, apagar = IDBFactory.prototype.deleteDatabase;
        IDBFactory.prototype.open = function (nome, ...resto) { return abrir.call(this, `teste-${nome}`, ...resto); };
        IDBFactory.prototype.deleteDatabase = function (nome) { return apagar.call(this, `teste-${nome}`); };
    }

    /* Dados falsos: 45 dias de estudo, erros, revisões e um baralho. Usa as funções do próprio site. */
    function semear() {
        // appData é um let global do script.js: não fica em window, mas o nome é visível aqui.
        const subs = appData.cycleItems || [];
        if (!subs.length || (appData.historyItems || []).length) return false;
        const DIA = 864e5, agora = Date.now(), iso = n => window.dataLocalISO(new Date(agora + n * DIA));
        appData.profileName = 'Estudante teste';
        let n = 1;
        for (let d = -45; d <= 0; d++) for (let k = 0; k < (d % 7 === 0 ? 0 : 3); k++) {
            const s = subs[(d + 60 + k * 3) % subs.length], t = s.topicos[(d + 60) % Math.min(4, s.topicos.length)], quando = new Date(agora + d * DIA);
            if (!t) continue;
            quando.setHours(8 + k * 2);
            const q = k === 1 ? 10 : 0, acertos = q ? 4 + (d + 60) % 6 : 0;
            const item = window.criarItemHistoricoRegistro({ id: agora + d * DIA + n++, materia: s.subject, subjectId: s.id, assunto: t.nome, topicId: t.id, dataISO: iso(d), segundos: 2400 + k * 900, atividade: 'estudo', tipoEstudo: ['teoria', 'questoes', 'revisao'][k], study: { questoes: q, acertos } });
            Object.assign(item, { dataISO: iso(d), subjectId: s.id, topicId: t.id, tempoSegundos: item.tempoSegundos || 2400 + k * 900, timestamp: quando.getTime() });
            appData.historyItems.push(item);
            t.ultimoEstudoEm = Math.max(t.ultimoEstudoEm || 0, quando.getTime()); t.questoes = (t.questoes || 0) + q; t.acertos = (t.acertos || 0) + acertos; t.vezesEstudado = (t.vezesEstudado || 0) + 1;
        }
        subs.forEach((s, i) => { for (let j = 0; j < i % 3 + 1; j++) if (s.topicos[j]) s.topicos[j].nivelDominio = 2; });
        const causas = ['interpretacao', 'conteudo', 'calculo', 'atencao', 'interpretacao', 'estrategia'];
        for (let i = 0; i < 14; i++) {
            const s = subs[i % subs.length], t = s.topicos[i % 3];
            if (t && window.normalizarItemCadernoErro) appData.cadernoErrosItems.push(window.normalizarItemCadernoErro({ id: agora - i * 1e6, materia: s.subject, assunto: t.nome, topicId: t.id, tipo: causas[i % 6], questao: 'Uma praça circular terá árvores plantadas a cada 4 metros em todo o contorno. Quantas árvores serão?', minhaResposta: 'B) 24', respostaCorreta: i % 2 ? 'C) 25' : '', regra: i % 3 === 0 ? 'Contorno fechado: estacas = intervalos' : '', origem: 'Exemplo do modo teste', dataISO: iso(-i) }));
        }
        for (let i = 0; i < 8; i++) {
            const s = subs[(i + 2) % subs.length], t = s.topicos[i % 4];
            if (t && window.normalizarItemRevisao) appData.revisoesItems.push(window.normalizarItemRevisao({ id: agora + 5000 + i, materia: s.subject, materiaIds: [s.id], assunto: t.nome, topicId: t.id, motivos: ['reforcar'], origem: 'sessao', dataEstudo: iso(-8 + i), dataAlvo: iso(i ? -2 + i : -6), status: 'pendente', criadoEm: agora - 8 * DIA }));
        }
        const fc = window.KingFlashcardsCore?.ensure(appData);
        if (fc && subs[1]) {
            fc.decks.push({ id: 'teste-d1', name: 'Leis de Newton', subjectId: String(subs[1].id), subjectIds: [String(subs[1].id)], topic: 'Leis', createdAt: agora, updatedAt: agora });
            for (let i = 0; i < 4; i++) fc.cards.push({ id: `teste-c${i}`, deckId: 'teste-d1', front: `O que diz a ${i + 1}ª lei?`, back: `Resposta ${i + 1}`, createdAt: agora, updatedAt: agora });
        }
        window.saveAppData();
        return true;
    }

    function recomecar() {
        if (!confirm('Apagar os dados do teste e começar de novo? Seus dados reais não mudam.')) return;
        localStorage.clear();
        sessionStorage.clear();
        location.reload();
    }

    function faixa() {
        if (document.getElementById('modoTeste')) return;
        const barra = document.createElement('div');
        barra.id = 'modoTeste';
        barra.setAttribute('role', 'status');
        barra.innerHTML = '<b>Modo teste</b><span>nada vai para sua conta</span><button type="button" data-t="novo">Recomeçar</button><a href="./">Sair</a>';
        // Faixa fina no topo da página, dentro do fluxo: empurra a tela para baixo em vez de cobrir botões.
        barra.style.cssText = 'position:relative;z-index:50;display:flex;justify-content:center;align-items:center;flex-wrap:wrap;gap:6px 10px;padding:max(4px,env(safe-area-inset-top)) 10px 4px;background:#f5a524;color:#201600;font:600 12px/1.2 system-ui,sans-serif;';
        for (const el of barra.querySelectorAll('button,a')) el.style.cssText = 'min-height:28px;padding:0 10px;border:0;border-radius:999px;background:rgba(255,255,255,.55);color:inherit;font:inherit;text-decoration:none;display:inline-flex;align-items:center;cursor:pointer;';
        barra.querySelector('span').style.cssText = 'font-weight:500;opacity:.85;';
        barra.querySelector('[data-t="novo"]').addEventListener('click', recomecar);
        document.body.prepend(barra);
        document.title = `TESTE · ${document.title.replace(/^TESTE · /, '')}`;
    }

    window.KingTeste = { PREFIXO, semear, recomecar };
    // Chamado pelo cloud-sync no lugar do login: entra sem conta e, na primeira vez, cria os dados falsos.
    window.KingTeste.entrar = () => {
        faixa();
        if (!original.get.call(localStorage, `${PREFIXO}semeado`)) {
            original.set.call(localStorage, `${PREFIXO}semeado`, '1');
            try { if (semear()) { location.reload(); return false; } } catch (erro) { console.warn('Modo teste: dados falsos incompletos.', erro); }
        }
        return true;
    };
})();
