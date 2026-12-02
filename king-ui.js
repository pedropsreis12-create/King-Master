/* Ajudantes de tela usados pelas abas novas: escape, modal, impressão em PDF. */
(() => {
    const esc = text => String(text ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const norm = text => String(text || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLocaleLowerCase('pt-BR').trim();
    const uid = prefix => `${prefix}-${crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
    const hm = seconds => { const m = Math.round((Number(seconds) || 0) / 60); return m >= 60 ? `${Math.floor(m / 60)}h${String(m % 60).padStart(2, '0')}` : `${m}min`; };
    const br = iso => iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '';
    const options = (list, selected) => list.map(([value, label]) => `<option value="${esc(value)}"${String(value) === String(selected ?? '') ? ' selected' : ''}>${esc(label)}</option>`).join('');
    let last = null;
    /* body e footer já chegam como HTML escapado por quem chama. */
    function modal(id, title, body, footer = '', wide = false) {
        document.getElementById(id)?.remove();
        last = document.activeElement;
        const node = document.createElement('div');
        node.className = `modal-overlay king-modal${wide ? ' wide' : ''}`;
        node.id = id;
        node.setAttribute('role', 'dialog'); node.setAttribute('aria-modal', 'true'); node.setAttribute('aria-labelledby', `${id}Title`);
        node.innerHTML = `<div class="modal-box"><button type="button" class="modal-close" data-close aria-label="Fechar">×</button><h2 id="${id}Title">${esc(title)}</h2><div class="king-modal-body">${body}</div>${footer ? `<div class="king-modal-footer">${footer}</div>` : ''}</div>`;
        const close = () => { node.remove(); node.dispatchEvent(new Event('king-close')); last?.focus?.(); };
        node.close = close;
        node.addEventListener('click', event => { if (event.target.closest('[data-close]')) close(); });
        node.addEventListener('keydown', event => { if (event.key === 'Escape') close(); });
        document.body.append(node);
        requestAnimationFrame(() => { node.classList.add('active'); (node.querySelector('[autofocus]') || node.querySelector('input, select, textarea, button:not([data-close])'))?.focus(); });
        return node;
    }
    /* "Salvar como PDF" é a própria janela de impressão do navegador. */
    function print(title, html) {
        document.getElementById('kingPrintFrame')?.remove();
        const frame = document.createElement('iframe');
        frame.id = 'kingPrintFrame'; frame.title = 'Documento para imprimir';
        frame.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0';
        frame.srcdoc = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>${esc(title)}</title><style>body{font:14px/1.5 system-ui,sans-serif;color:#111;margin:18mm}h1{font-size:22px;margin:0 0 4px}h2{font-size:17px;margin:22px 0 8px;border-bottom:1px solid #999;padding-bottom:4px}h3{font-size:15px;margin:12px 0 4px}table{width:100%;border-collapse:collapse}td,th{border:1px solid #bbb;padding:5px 8px;text-align:left}img{max-width:100%;max-height:110mm}.q{break-inside:avoid;margin:0 0 18px}.break{break-before:page}ol{padding-left:22px}.muted{color:#555}@page{margin:0}</style></head><body>${html}</body></html>`;
        frame.onload = async () => {
            await Promise.all([...frame.contentDocument.images].map(img => img.complete ? 0 : new Promise(done => { img.onload = img.onerror = done; setTimeout(done, 5000); })));
            frame.contentWindow.focus(); frame.contentWindow.print();
        };
        document.body.append(frame);
        return frame;
    }
    window.KingUI = { esc, norm, uid, hm, br, options, modal, print };
})();
