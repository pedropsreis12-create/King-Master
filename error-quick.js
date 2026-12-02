/* Caderno de Erros: registro em cerca de 10 segundos, caixa "A completar" e banco de gatilhos. */
(() => {
    const Core = window.KingErrorQuickCore, UI = window.KingUI;
    const root = document.getElementById('errorQuick');
    if (!Core || !UI || !root) return;
    const { esc } = UI;
    const CACHE = 'king-erros-imagens';
    const state = { image: null, busy: false, preset: {} };
    const pendingUrl = id => `./__erro-pendente/${encodeURIComponent(appData.accountUid || 'local')}/${id}`;

    async function keepLocal(image, errorId) {
        try { await (await caches.open(CACHE)).put(pendingUrl(image.id), new Response(JSON.stringify({ ...image, errorId }))); return true; } catch { return false; }
    }
    async function upload(image, errorId) {
        await window.kingCloud.saveErrorImage({ ...image, errorId });
        try { await (await caches.open(CACHE)).delete(pendingUrl(image.id)); } catch { /* a fila tenta de novo */ }
    }
    /* Imagens que não subiram (sem internet) são reenviadas depois. */
    let flushing = false;
    async function flush() {
        if (flushing || !window.kingCloud?.saveErrorImage || !navigator.onLine || !appData.accountUid) return;
        flushing = true;
        try {
            const cache = await caches.open(CACHE), prefix = new URL(pendingUrl(''), location.href).href;
            for (const request of await cache.keys()) {
                if (!request.url.startsWith(prefix)) continue;
                const image = await (await cache.match(request)).json();
                cadernoErroImagemCache.set(image.id, image);
                if (!appData.cadernoErrosItems.some(item => Number(item.id) === Number(image.errorId))) { await cache.delete(request); continue; }
                await upload(image, image.errorId).catch(() => {});
            }
        } catch { /* sem Cache API */ } finally { flushing = false; }
    }
    async function askAi(id, image) {
        try {
            await window.kingGeminiReady;
            if (!window.kingGemini?.diagnoseError) return;
            const item = appData.cadernoErrosItems.find(entry => Number(entry.id) === id);
            if (!item) return;
            const hint = await window.kingGemini.diagnoseError({ question: item.questao, images: image ? [image.dataUrl] : [], topic: item.assunto === Core.NO_TOPIC ? '' : item.assunto, attempt: item.minhaResposta, correct: item.respostaCorreta, subjects: appData.cycleItems.map(subject => subject.subject) });
            const index = appData.cadernoErrosItems.findIndex(entry => Number(entry.id) === id);
            if (index < 0) return;
            const now = appData.cadernoErrosItems[index];
            const filled = Core.fill(now, hint, appData.cycleItems.map(subject => subject.subject));
            // A resposta da IA é só sugestão: não dá o registro como completo sozinha.
            const answer = filled.respostaCorreta; delete filled.respostaCorreta;
            appData.cadernoErrosItems[index] = normalizarItemCadernoErro({ ...now, ...filled, sugestao: { resposta: answer || '', regra: hint.rule || '' }, atualizadoEm: Date.now() });
            saveAppData(); renderizarCadernoErros(); renderizarRevisoes();
            showToast('A IA preencheu matéria e assunto. Confira em "A completar".');
        } catch { /* Tudo pode ser preenchido à mão depois. */ }
    }
    /* Um toque na causa salva. Nenhum outro campo é obrigatório. */
    function add(cause, { image = null, ...fields } = {}) {
        if (!CADERNO_ERROS_TIPOS[cause]) return 0;
        const id = appData.cadernoErrosItems.reduce((max, item) => Math.max(max, Number(item.id) || 0), Date.now()) + 1;
        const before = appData.cadernoErrosItems;
        const meta = image ? [{ id: image.id, name: image.name, context: 'question', type: image.type, width: image.width, height: image.height }] : [];
        appData.cadernoErrosItems = [...before, normalizarItemCadernoErro({ materia: Core.NO_SUBJECT, assunto: Core.NO_TOPIC, ...fields, id, tipo: cause, imagens: meta, pendente: true, etapaRevisao: 0, proximaRevisao: dataCadernoErroComDias(1), criadoEm: Date.now() })];
        try { saveAppData(); } catch { appData.cadernoErrosItems = before; showToast('Não foi possível salvar o erro. Tente de novo.', true); return 0; }
        if (image) {
            cadernoErroImagemCache.set(image.id, image);
            keepLocal(image, id).then(kept => upload(image, id).catch(() => showToast(kept ? 'Erro salvo. A imagem sobe quando a internet voltar.' : 'Erro salvo, mas a imagem não subiu. Anexe de novo em Editar.', !kept)));
        }
        const missing = fields.materia && fields.assunto ? false : true;
        if (image || (missing && String(fields.questao || '').length >= 20) || (fields.questao && !fields.gatilho)) askAi(id, image);
        renderizarCadernoErros(); renderizarRevisoes(); atualizarIndicadoresNavegacao();
        return id;
    }
    async function setImage(file) {
        if (!file || state.busy) return;
        state.busy = true; status('Preparando a imagem…');
        try { state.image = await otimizarImagemCadernoErro(file); status('Pronta. Toque na causa para salvar.'); }
        catch (error) { status(error.message || 'Não foi possível ler a imagem.'); }
        state.busy = false; renderCapture();
    }
    const status = text => { const node = root.querySelector('[data-eq-status]'); if (node) node.textContent = text; };
    const ready = () => Boolean(state.image || root.querySelector('#eqText')?.value.trim());
    function renderCapture() {
        const preview = root.querySelector('[data-eq-preview]');
        preview.innerHTML = state.image ? `<img src="${esc(state.image.dataUrl)}" alt="Questão que será registrada"><button type="button" class="cycle-btn" data-eq="clear">Trocar imagem</button>` : '';
        root.querySelectorAll('[data-eq-cause]').forEach(button => { button.disabled = !ready(); });
    }
    function renderLists() {
        const items = obterItensCadernoErros(), open = items.filter(Core.incomplete), groups = Core.triggers(items);
        const subjects = [['', 'Sem matéria'], ...appData.cycleItems.map(subject => [subject.subject, subject.subject])];
        const box = document.getElementById('errorCompleteBox');
        const editing = box.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
        if (!editing) {
            const wasOpen = box.querySelector('details')?.open;
            box.innerHTML = open.length ? `<details class="widget eq-box"${wasOpen ? ' open' : ''}><summary><strong>A completar: ${open.length}</strong><small>Sem pressa: complete no bloco de revisão.</small></summary>${open.map(item => `<form class="eq-complete" data-id="${item.id}">
                ${htmlMiniaturasCadernoErro(item.imagens.filter(image => image.context !== 'rule'), 'card')}<p>${esc(item.questao || 'Questão na imagem')}</p>
                <div class="eq-grid"><label>Matéria<select class="cycle-input" name="materia">${UI.options(subjects.some(([value]) => value === item.materia) || item.materia === Core.NO_SUBJECT ? subjects : [...subjects, [item.materia, item.materia]], item.materia === Core.NO_SUBJECT ? '' : item.materia)}</select></label>
                <label>Assunto<input class="cycle-input" name="assunto" maxlength="80" value="${item.assunto === Core.NO_TOPIC ? '' : esc(item.assunto)}"></label>
                <label>Gatilho<input class="cycle-input" name="gatilho" maxlength="120" value="${esc(item.gatilho)}" placeholder="Ex.: estacas em contorno fechado"></label>
                <label>Resposta certa<input class="cycle-input" name="respostaCorreta" maxlength="900" value="${esc(item.respostaCorreta)}" placeholder="${esc(item.sugestao?.resposta ? `IA sugere: ${item.sugestao.resposta}` : '')}"></label>
                <label class="wide">Regra de uma frase<input class="cycle-input" name="regra" maxlength="240" value="${esc(item.regra)}" placeholder="${esc(item.sugestao?.regra ? `IA sugere: ${item.sugestao.regra}` : 'Ex.: contorno fechado: estacas = intervalos')}"></label></div>
                <div class="eq-actions">${item.sugestao?.regra || item.sugestao?.resposta ? '<button type="button" class="cycle-btn" data-eq="suggest">Usar sugestão da IA</button>' : ''}<button class="cycle-btn primary">Salvar</button></div></form>`).join('')}</details>` : '';
            carregarImagensCadernoErro(box);
        }
        const bank = document.getElementById('errorTriggerBank'), bankOpen = bank.querySelector('details')?.open;
        bank.innerHTML = groups.length ? `<details class="widget eq-box"${bankOpen ? ' open' : ''}><summary><strong>Banco de gatilhos: ${groups.length}</strong><small>Erros com o mesmo padrão, juntos.</small></summary>${groups.map(group => `<article class="eq-trigger"><div><strong>${esc(group.label)}</strong><small>${group.items.length} ${group.items.length === 1 ? 'erro' : 'erros'} · ${esc([...new Set(group.items.map(item => item.assunto))].slice(0, 3).join(', '))}</small>${group.rules.filter(rule => Core.key(rule) !== Core.key(group.label)).map(rule => `<p>${esc(rule)}</p>`).join('')}</div><button type="button" class="cycle-btn" data-eq="twins" data-id="${group.items[0].id}">Questões-gêmeas</button></article>`).join('')}</details>` : '';
    }
    function twins(id) {
        const item = obterItensCadernoErros().find(entry => entry.id === Number(id));
        const subject = item && appData.cycleItems.find(entry => UI.norm(entry.subject) === UI.norm(item.materia));
        if (!subject || item.assunto === Core.NO_TOPIC) return showToast('Escolha a matéria e o assunto deste erro para gerar questões-gêmeas.', true);
        window.KingPractice?.open({ subjectId: subject.id, topic: item.assunto, count: 5, autoReview: false, focus: [item.gatilho, item.regra, item.questao.slice(0, 100)].filter(Boolean) });
    }
    root.innerHTML = `<div class="eq-head"><div><h2>Registro rápido</h2><p>Cole com Ctrl+V ou envie a imagem, e toque na causa. Só isso.</p></div><label class="cycle-btn eq-send">Enviar imagem<input type="file" id="eqFile" accept="image/png,image/jpeg,image/webp" hidden></label></div>
        <div data-eq-preview class="eq-preview"></div><textarea id="eqText" class="cycle-input" rows="2" maxlength="1200" aria-label="Questão em texto, opcional" placeholder="Sem imagem? Escreva ou cole a questão aqui."></textarea>
        <p data-eq-status role="status"></p><div class="eq-causes" role="group" aria-label="Causa do erro">${Core.CAUSES.map(([id, label]) => `<button type="button" data-eq-cause="${id}" disabled>${label}</button>`).join('')}</div>`;
    root.addEventListener('input', event => { if (event.target.id === 'eqText') renderCapture(); });
    root.addEventListener('change', event => { if (event.target.id === 'eqFile') { setImage(event.target.files[0]); event.target.value = ''; } });
    root.addEventListener('click', event => {
        const cause = event.target.closest('[data-eq-cause]')?.dataset.eqCause;
        if (cause && ready()) {
            const id = add(cause, { image: state.image, questao: root.querySelector('#eqText').value.trim() });
            if (!id) return;
            state.image = null; root.querySelector('#eqText').value = ''; status('');
            renderCapture(); showToast('Erro salvo. Complete depois em "A completar".');
        }
        if (event.target.closest('[data-eq="clear"]')) { state.image = null; status(''); renderCapture(); }
    });
    document.getElementById('caderno-erros').addEventListener('click', event => {
        const button = event.target.closest('[data-eq]');
        if (button?.dataset.eq === 'twins') twins(button.dataset.id);
        if (button?.dataset.eq === 'suggest') {
            const form = button.closest('form'), item = obterItensCadernoErros().find(entry => entry.id === Number(form.dataset.id));
            for (const [field, value] of [['respostaCorreta', item?.sugestao?.resposta], ['regra', item?.sugestao?.regra]]) if (!form.elements[field].value.trim() && value) form.elements[field].value = value;
            showToast('Sugestão colocada nos campos. Confira e toque em Salvar.');
        }
    });
    document.getElementById('errorCompleteBox').addEventListener('submit', event => {
        event.preventDefault();
        const form = event.target, index = obterItensCadernoErros().findIndex(item => item.id === Number(form.dataset.id));
        if (index < 0) return;
        const values = Object.fromEntries(['materia', 'assunto', 'gatilho', 'respostaCorreta', 'regra'].map(name => [name, form.elements[name].value.trim()]));
        const item = normalizarItemCadernoErro({ ...appData.cadernoErrosItems[index], ...values, atualizadoEm: Date.now() });
        item.pendente = Core.incomplete(item);
        appData.cadernoErrosItems[index] = item;
        document.activeElement.blur();
        saveAppData(); renderizarCadernoErros(); renderizarRevisoes();
        showToast(item.pendente ? 'Salvo. Ainda falta a resposta certa ou a regra.' : 'Erro completo.');
    });
    document.addEventListener('paste', event => {
        if (!document.getElementById('caderno-erros').classList.contains('active') || document.querySelector('.modal-overlay.active, dialog[open]')) return;
        const file = [...(event.clipboardData?.files || [])].find(entry => entry.type.startsWith('image/'));
        if (file) { event.preventDefault(); setImage(file); }
    });
    /* Imagem vinda do menu Compartilhar do tablet (guardada pelo service worker). */
    async function takeShared() {
        if (!new URLSearchParams(location.search).has('erro-compartilhado') || document.documentElement.classList.contains('auth-pending')) return false;
        history.replaceState(null, '', location.pathname);
        try {
            const cache = await caches.open(CACHE), response = await cache.match('./__erro-compartilhado');
            if (!response) return true;
            const blob = await response.blob(); await cache.delete('./__erro-compartilhado');
            showSection('caderno-erros');
            await setImage(new File([blob], 'questao', { type: blob.type }));
            root.scrollIntoView({ block: 'center' });
        } catch { showToast('Não foi possível abrir a imagem compartilhada. Use "Enviar imagem".', true); }
        return true;
    }
    if (new URLSearchParams(location.search).has('erro-compartilhado')) {
        const observer = new MutationObserver(async () => { if (await takeShared()) observer.disconnect(); });
        observer.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
        takeShared().then(done => { if (done) observer.disconnect(); });
    }
    window.addEventListener('online', flush);
    window.addEventListener('king-master-section', event => { if (event.detail === 'caderno-erros') flush(); });
    setTimeout(flush, 15000);
    window.KingErrorQuick = { add, setImage, renderLists, twins, pendingCount: () => obterItensCadernoErros().filter(Core.incomplete).length };
    renderCapture(); renderizarCadernoErros();
})();
