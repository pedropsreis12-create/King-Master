/* Importar prova em PDF: a IA (Gemini) lê, o aluno confere e só então entra no banco. */
(() => {
    const Core = window.KingTrainerCore, UI = window.KingUI;
    if (!Core || !UI) return;
    const { esc } = UI, MAX_FILE = 25 * 1024 * 1024;
    function chunks(pages, limit = 9000) {
        const out = [];
        for (const page of pages) { if (out.length && (out.at(-1) + page).length <= limit) out[out.length - 1] += `\n${page}`; else out.push(page); }
        return out;
    }
    const topics = () => appData.cycleItems.map(subject => `${subject.subject}: ${(subject.topicos || []).map(t => t.nome).join('; ')}`).join('\n').slice(0, 9000);
    function open() {
        const node = UI.modal('examImportModal', 'Importar prova em PDF', `<form id="examForm" class="eq-grid"><label class="wide">Prova (PDF)<input class="cycle-input" type="file" name="file" accept="application/pdf" required></label><label>Nome da prova<input class="cycle-input" name="name" maxlength="40" placeholder="FUVEST" required></label><label>Ano<input class="cycle-input" name="year" type="number" min="1980" max="2100" value="${new Date().getFullYear()}" required></label><label class="wide">Gabarito (opcional)<textarea class="cycle-input" name="key" rows="3" maxlength="4000" placeholder="1-A 2-C 3-E"></textarea></label></form><p class="king-muted">As páginas são enviadas ao Gemini para leitura. Nada é salvo antes da sua conferência.</p><p role="status"></p>`, '<button type="button" class="cycle-btn" data-close>Cancelar</button><button class="cycle-btn primary" form="examForm">Ler prova</button>', true);
        let stopped = false;
        node.addEventListener('king-close', () => { stopped = true; });
        node.querySelector('form').addEventListener('submit', async event => {
            event.preventDefault();
            const el = event.target.elements, file = el.file.files[0], status = node.querySelector('[role=status]'), button = node.querySelector('button[form]');
            if (!file || file.size > MAX_FILE) { status.textContent = 'Escolha um PDF de até 25 MB.'; return; }
            const meta = { name: el.name.value.trim(), year: Number(el.year.value) }, key = el.key.value.trim();
            button.disabled = true;
            const found = [];
            let failed = 0;
            try {
                status.textContent = 'Abrindo o PDF…';
                await window.kingGeminiReady;
                if (!window.kingGemini?.importExam) throw new Error('A IA não está disponível agora. Entre na sua conta e tente de novo.');
                let parts;
                try { parts = chunks(await window.KingSyllabusPdf.extract(file)).map(text => ({ text })); }
                catch (error) { if (!/imagem/.test(error.message)) throw error; parts = (await window.KingSyllabusPdf.renderAgendaImages(file)).map(image => ({ images: [image] })); }
                for (let i = 0; i < parts.length; i++) {
                    status.textContent = `Lendo a parte ${i + 1} de ${parts.length}… ${found.length} questões até agora.`;
                    try { found.push(...Core.exam(await window.kingGemini.importExam({ ...parts[i], key, topics: topics(), previous: i ? String(parts[i - 1].text || '').slice(-1500) : '' }))); } catch (error) { failed++; if (parts.length === 1) throw error; }
                    if (stopped) return;
                }
                const unique = [...new Map(found.map(q => [q.number || q.stem.slice(0, 80), q])).values()];
                if (!unique.length) throw new Error('Não encontrei questões objetivas completas neste PDF.');
                node.close(); review(unique, meta, failed);
            } catch (error) { status.textContent = error.message || 'Não foi possível ler a prova.'; button.disabled = false; }
        });
    }
    function review(list, meta, failed) {
        const key = window.KingChecklistCore.key;
        const guess = q => { const subject = appData.cycleItems.find(s => key(s.subject) === key(q.subject)), topic = subject?.topicos?.find(t => key(t.nome) === key(q.topic)); return { subject, topic }; };
        const options = q => { const g = guess(q), value = g.topic ? `${g.subject.id}|${g.topic.id}` : ''; return `<option value="">Escolha o conteúdo</option>${appData.cycleItems.map(s => `<optgroup label="${esc(s.subject)}">${(s.topicos || []).map(t => `<option value="${esc(`${s.id}|${t.id}`)}"${value === `${s.id}|${t.id}` ? ' selected' : ''}>${esc(t.nome)}</option>`).join('')}</optgroup>`).join('')}`; };
        const node = UI.modal('examReviewModal', `Conferir ${meta.name} ${meta.year}`, `<p class="king-muted">${list.length} questões lidas.${failed ? ` ${failed} parte(s) do PDF não puderam ser lidas.` : ''} Confira texto e resposta. As que dependem de figura ou sem resposta vêm desmarcadas.</p>${list.map((q, i) => `<details class="king-card" data-q="${i}"${i ? '' : ' open'}><summary><input type="checkbox" data-use aria-label="Salvar questão ${esc(q.number || i + 1)}"${q.correct >= 0 && !q.figure ? ' checked' : ''}> <strong>${esc(q.number || i + 1)}.</strong> ${esc(q.stem.slice(0, 90))}…${q.figure ? ' <span class="ck-status is-estudo">precisa da figura</span>' : ''}</summary><label>Enunciado<textarea class="cycle-input" data-f="stem" rows="6">${esc(q.stem)}</textarea></label>${q.choices.map((c, k) => `<label>${'ABCDE'[k]}<input class="cycle-input" data-choice="${k}" value="${esc(c)}"></label>`).join('')}<div class="eq-grid"><label>Resposta<select class="cycle-input" data-f="correct">${UI.options([[-1, 'Escolha'], ...q.choices.map((_, k) => [k, 'ABCDE'[k]])], q.correct)}</select></label><label>Dificuldade<select class="cycle-input" data-f="dif">${UI.options([[1, 'Fácil'], [2, 'Médio'], [3, 'Difícil']], q.dif)}</select></label><label class="wide">Conteúdo<select class="cycle-input" data-f="topic">${options(q)}</select></label></div></details>`).join('')}`, '<button type="button" class="cycle-btn" data-close>Descartar</button><button type="button" class="cycle-btn primary" data-save>Salvar marcadas</button>', true);
        node.querySelector('[data-save]').addEventListener('click', () => {
            const ready = []; let missing = 0;
            node.querySelectorAll('[data-q]').forEach(row => {
                if (!row.querySelector('[data-use]').checked) return;
                const get = f => row.querySelector(`[data-f="${f}"]`).value, q = list[Number(row.dataset.q)], [subjectId, topicId] = get('topic').split('|');
                const choices = [...row.querySelectorAll('[data-choice]')].map(input => input.value.trim());
                if (Number(get('correct')) < 0 || !topicId || get('stem').trim().length < 15 || choices.some(c => !c)) { missing++; row.open = true; return; }
                ready.push({ ...q, stem: get('stem').trim(), choices, correct: Number(get('correct')), dif: Number(get('dif')), subjectId, topicId });
            });
            if (missing) return showToast(`${missing} questões marcadas estão sem resposta, conteúdo ou texto.`, true);
            if (!ready.length) return showToast('Marque ao menos uma questão.', true);
            const before = window.KingQuestoesBanco.banco().importadas;
            const saved = window.KingQuestoesBanco.guardarImportadas(ready, meta);
            if (!saved) return;
            node.close(); window.KingTrainer?.refresh();
            mostrarDesfazer(`${saved} questões salvas no banco.`, () => { window.KingQuestoesBanco.banco().importadas = before; saveAppData(); window.KingTrainer?.refresh(); });
        });
    }
    window.KingExamImport = { open, review };
})();
