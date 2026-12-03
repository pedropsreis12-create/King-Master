/* Tela da IA: começo, atalhos, copiar e largura do painel. A conversa e as ações ficam em ai-assistant.js. */
(() => {
    'use strict';
    const $ = id => document.getElementById(id), panel = $('aiQgPanel'), input = $('aiQgInput'), chips = $('iaChips'), WIDE = 'qg_ia_larga';
    const { ph } = window.KingBase, { esc } = window.KingUI;

    const lastTopic = () => {
        const last = [...(appData.historyItems || [])].sort((a, b) => Number(b.id) - Number(a.id))[0];
        const subject = String(last?.materia || appData.cycleItems?.[0]?.subject || '').trim(), topic = String(last?.assunto || '').trim();
        return topic && subject ? `${topic} (${subject})` : subject;
    };
    // Cartões: [ícone, cor, título, detalhe, pedido, só preencher o campo]
    function cards() {
        const topic = lastTopic(), errors = (appData.cadernoErrosItems || []).length;
        return [
            ['target', '#1d5fd1', 'O que estudar agora', 'Com base no seu progresso', 'O que devo estudar agora?'],
            ['brain', '#7b3fd1', 'Explicar um assunto', topic ? `Por exemplo: ${topic}` : 'Passo a passo, com exemplo', 'Explique passo a passo, com um exemplo: ', true],
            ['question', '#c2410c', 'Criar uma questão', topic ? `Sobre ${topic}` : 'Você escolhe o assunto', topic ? `Crie uma questão no estilo ENEM sobre ${topic}. Espere minha resposta antes de corrigir.` : 'Crie uma questão no estilo ENEM sobre ', !topic],
            errors ? ['pencil-line', '#178a45', 'Analisar meus erros', `${errors} ${errors === 1 ? 'erro' : 'erros'} no caderno`, 'Analise meus erros do caderno e diga o que devo revisar primeiro.']
                : ['chart-bar', '#178a45', 'Ver meu progresso', 'Resumo dos seus estudos', 'Como está meu progresso?']
        ];
    }
    function start() {
        const node = document.createElement('section'), name = String(appData.profileName || '').trim().split(/\s+/)[0];
        node.className = 'ia-start';
        node.innerHTML = `<div><h2>${name ? `Olá, ${esc(name)}!` : 'Olá!'}</h2><p>Tire dúvidas ou peça algo no site. Nenhuma mudança é feita sem você conferir.</p></div><div class="ia-cards">${cards().map(([icon, color, title, detail], i) => `<button type="button" class="ia-card" style="--c:${color}" data-ia-card="${i}">${ph(icon)}<b>${title}</b><small>${esc(detail)}</small></button>`).join('')}</div>`;
        return node;
    }
    function fill(text) { input.value = text; grow(); input.focus(); input.setSelectionRange(text.length, text.length); }
    function grow() {
        input.style.height = '44px';
        if (input.value) input.style.height = `${Math.min(160, input.scrollHeight)}px`;
        panel.classList.toggle('empty-text', !input.value.trim());
    }
    // Chamado a cada vez que a conversa é redesenhada.
    function draw(container) {
        const talk = appData.aiConversation || [], last = talk[talk.length - 1], busy = estadoIaQg.processando;
        panel.classList.toggle('busy', busy);
        $('iaNew').hidden = busy || !talk.length;
        $('iaStatus').classList.toggle('on', Boolean(window.kingGemini?.available));
        $('iaStatus').textContent = window.kingGemini?.available ? 'Gemini conectado' : 'Gemini';
        if (!talk.length) { container.replaceChildren(start()); }
        else [...container.querySelectorAll('.ai-qg-message.assistant')].forEach((node, i) => {
            const small = node.querySelector(':scope > small');
            if (!small || node === estadoIaQg.rascunho) return;
            const foot = document.createElement('div');
            foot.className = 'ia-foot';
            foot.innerHTML = `<span>${esc(small.textContent)}</span><button type="button" data-ia-copy="${i}">Copiar</button>`;
            small.replaceWith(foot);
        });
        const tools = (window.KingNavIA?.() || []).map(([name], i) => `<button type="button" class="tool" data-ia-tool="${i}">${ph('sparkle')}${esc(name)}</button>`);
        let next = [];
        if (!busy && last?.role === 'assistant' && !estadoIaQg.pendente) {
            if (estadoIaQg.falhou) next = ['Tentar de novo'];
            else if (!estadoIaQg.desfazer && last.text.length > 220) next = ['Explique mais simples', 'Dê outro exemplo', 'Crie uma questão sobre isso'];
        }
        chips.innerHTML = busy ? '' : next.map(text => `<button type="button" data-ia-next="${text}">${text}</button>`).join('') + tools.join('');
        grow();
    }
    function wide(on) {
        panel.classList.toggle('wide', on);
        $('iaWide').classList.toggle('on', on);
        $('iaWide').setAttribute('aria-pressed', String(on));
        $('iaWide').title = on ? 'Diminuir a tela' : 'Aumentar a tela';
        grow();
    }
    panel.addEventListener('click', event => {
        const button = event.target.closest('button');
        if (!button) return;
        const data = button.dataset;
        if (data.iaCard !== undefined) { const [, , , , text, only] = cards()[Number(data.iaCard)]; only ? fill(text) : processarEntradaIa(text); }
        if (data.iaTool !== undefined) { const action = window.KingNavIA()[Number(data.iaTool)]; toggleIaQg(false); action?.[1](); }
        if (data.iaNext === 'Tentar de novo') { const mine = [...appData.aiConversation].reverse().find(item => item.role === 'user'); if (mine) processarEntradaIa(mine.text); }
        else if (data.iaNext) processarEntradaIa(data.iaNext);
        if (data.iaCopy !== undefined) {
            const item = appData.aiConversation.filter(entry => entry.role === 'assistant')[Number(data.iaCopy)];
            Promise.resolve().then(() => navigator.clipboard.writeText(item.text)).then(() => { button.textContent = 'Copiado'; setTimeout(() => { button.textContent = 'Copiar'; }, 1600); }, () => showToast('Não foi possível copiar.', true));
        }
        if (button.id === 'iaWide') { const on = !panel.classList.contains('wide'); wide(on); try { localStorage.setItem(WIDE, on ? '1' : ''); } catch { /* vale só nesta visita */ } }
        if (button.id === 'iaNew') {
            const before = [...appData.aiConversation];
            limparConversaIa(true);
            mostrarDesfazer('Conversa apagada.', () => { appData.aiConversation = [...before, ...appData.aiConversation].slice(-24); saveAppData(); renderizarConversaIa(); });
            input.focus();
        }
    });
    input.addEventListener('input', grow);
    $('aiQgVoice').hidden = !(window.SpeechRecognition || window.webkitSpeechRecognition);
    let saved = ''; try { saved = localStorage.getItem(WIDE) || ''; } catch { /* sem memória local */ }
    wide(saved === '1');
    window.KingIaTela = { draw };
    renderizarConversaIa();
})();
