/* Roda a correção dos conteúdos uma vez (depois que a conta carrega): backup, correção, resumo com Desfazer
   e a lista "Para conferir". A lógica fica em limpeza-conteudos-core.js. */
(() => {
    const L = window.KingLimpezaConteudos, UI = window.KingUI, B = window.KingBase;
    if (!L || !UI || !B) return;
    const { esc, hm } = UI;
    let rodando = false;

    async function rodar() {
        if (rodando || !L.precisa(appData)) return;
        rodando = true;
        try {
            // 1. Backup antes de tudo; sem backup, não mexe em nada.
            const backup = await window.KingAutoBackup?.marco?.('antes-da-limpeza-de-conteudos');
            if (!backup) { console.warn('Limpeza dos conteúdos adiada: o backup não pôde ser feito.'); return; }
            const resumo = L.aplicar(appData);
            appData.limpezaConteudos.backupId = backup;
            saveAppData();
            atualizar();
            mostrarResumo(resumo, backup);
        } catch (erro) { console.error('Limpeza dos conteúdos falhou; nada foi salvo.', erro); }
        finally { rodando = false; }
    }
    function atualizar() {
        for (const fn of ['renderizarCiclo', 'renderizarHistorico', 'renderizarRevisoes']) try { window[fn]?.(); } catch { /* segue */ }
        try { window.KingMaterias?.render?.(); window.KingHoje?.render?.(); } catch { /* segue */ }
    }

    function mostrarResumo(resumo, backup) {
        const linhas = resumo.materias.map(m => `<li><b>${esc(m.materia)}</b><span>${m.antes} → ${m.depois} conteúdos</span><small>${[m.movidos && `${m.movidos} ${m.movidos === 1 ? "virou assunto" : "viraram assuntos"}`, m.juntados && `${m.juntados} ${m.juntados === 1 ? "repetido juntado" : "repetidos juntados"}`, m.conferir && `${m.conferir} para conferir`].filter(Boolean).join(' · ') || 'arrumada'}</small></li>`).join('');
        const node = UI.modal('limpezaResumo', 'Matérias arrumadas', `<div class="lz">
            <p>Cada matéria ficou só com os conteúdos do checklist (${resumo.depois} no total). Nenhuma sessão nem tempo estudado foi apagado, e uma cópia dos dados de antes foi guardada.</p>
            <ul class="lz-list">${linhas}</ul>
            ${resumo.conferir ? `<p class="lz-note">${B.ph('check-circle')}<span>${resumo.conferir === 1 ? '1 item não bateu' : `${resumo.conferir} itens não bateram`} com nenhum conteúdo: estão em <b>Para conferir</b>, esperando você decidir.</span></p>` : ''}
        </div>`, `<button type="button" class="qg-btn light" data-lz="desfazer">${B.ph('arrow-counter-clockwise')} Desfazer</button>${resumo.conferir ? '<button type="button" class="qg-btn light" data-lz="conferir">Para conferir</button>' : ''}<button type="button" class="qg-btn" data-close autofocus>Entendi</button>`);
        node.addEventListener('click', event => {
            const acao = event.target.closest('[data-lz]')?.dataset.lz;
            if (acao === 'desfazer') desfazer(backup);
            if (acao === 'conferir') { node.close(); abrirConferir(); }
        });
    }
    async function desfazer(backup) {
        // Volta a cópia de antes e marca como desfeita: a correção não roda de novo sozinha (nem em outro aparelho).
        const copia = (await window.KingAutoBackup.list()).find(item => item.id === backup);
        if (!copia?.data) return showToast('Não achei a cópia de antes neste navegador. Veja Ajustes > Cópias automáticas.', true);
        if (!confirm('Voltar as matérias para como estavam antes da arrumação?')) return;
        appData = { ...copia.data, accountUid: appData.accountUid, limpezaConteudos: { versao: L.VERSAO, desfeitaEm: Date.now() }, lastModifiedAt: Date.now() };
        saveAppData();
        showToast('Desfeito. Recarregando…');
        setTimeout(() => location.reload(), 600);
    }

    function abrirConferir() {
        const lista = L.pendentes(appData);
        const corpo = lista.length ? `<p class="qg-muted">Escolha em qual conteúdo cada item entra como assunto, ou apague (o tempo estudado continua contando na matéria).</p><div class="lz-conf">${lista.map(({ materia, topico, segundos, registros }) => `
            <div class="lz-row" data-subject="${esc(materia.id)}" data-id="${esc(topico.id)}" ${window.KingMaterias?.color?.(materia) || ''}>
                <div class="lz-info"><b>${esc(topico.nome || 'Sem nome')}</b><small>${esc(materia.subject)}${segundos ? ` · ${hm(segundos)} estudados` : ''}${registros ? ` · ${registros} ${registros === 1 ? 'sessão' : 'sessões'}` : ''}</small></div>
                <select aria-label="Conteúdo de destino"><option value="">Juntar em…</option>${materia.topicos.map(t => `<option value="${esc(t.id)}">${esc(t.nome)}</option>`).join('')}</select>
                <button type="button" class="qg-btn light" data-lz="juntar">Juntar</button>
                <button type="button" class="qg-round" data-lz="apagar" aria-label="Apagar ${esc(topico.nome || '')}">${B.ph('trash')}</button>
            </div>`).join('')}</div>` : '<p>Nada para conferir. Tudo arrumado.</p>';
        const node = UI.modal('limpezaConferir', `Para conferir${lista.length ? ` (${lista.length})` : ''}`, corpo, '<button type="button" class="qg-btn" data-close>Fechar</button>', true);
        node.addEventListener('click', event => {
            const botao = event.target.closest('[data-lz]'), linha = botao?.closest('.lz-row');
            if (!linha) return;
            const { subject, id } = linha.dataset;
            if (botao.dataset.lz === 'juntar') {
                const destino = linha.querySelector('select').value;
                if (!destino) return showToast('Escolha o conteúdo.', true);
                if (L.juntar(appData, subject, id, destino)) { saveAppData(); atualizar(); linha.remove(); showToast('Juntado como assunto.'); }
            }
            if (botao.dataset.lz === 'apagar' && confirm('Apagar este item? O tempo estudado continua na matéria.')) {
                if (L.apagar(appData, subject, id)) { saveAppData(); atualizar(); linha.remove(); }
            }
            if (!node.querySelector('.lz-row')) { node.close(); window.KingMaterias?.render?.(); }
        });
    }

    const aoEntrar = window.KingAbertura?.aoEntrar || (acao => window.addEventListener('king-master-auth-ready', acao));
    aoEntrar(() => setTimeout(rodar, 1500));
    window.KingLimpeza = { rodar, abrirConferir, mostrarResumo };
})();
