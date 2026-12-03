/* Dica dos gráficos: data-tip="título|detalhe". Mouse, toque e teclado. */
(() => {
    const tip = document.createElement('div');
    tip.className = 'qg-tip'; tip.setAttribute('role', 'tooltip'); tip.hidden = true;
    document.body.append(tip);
    let tipOn = null;
    function hideTip() { tipOn?.classList.remove('tip-on'); tipOn?.parentElement?.classList.remove('tip-in'); tipOn = null; tip.hidden = true; }
    function showTip(node, x, y) {
        if (node !== tipOn) {
            hideTip(); tipOn = node;
            const [title, ...rest] = node.dataset.tip.split('|'), css = getComputedStyle(node), color = css.getPropertyValue('--c').trim() || css.backgroundColor, dot = document.createElement('i'), b = document.createElement('b'), small = document.createElement('small');
            dot.style.background = node instanceof SVGElement ? css.fill : node.matches('[data-tip-plain]') ? 'transparent' : color; b.textContent = title; small.textContent = rest.join('|');
            tip.replaceChildren(dot, b, small);
            node.classList.add('tip-on'); node.parentElement?.classList.add('tip-in');
            tip.hidden = false;
        }
        const r = tip.getBoundingClientRect(), box = node.getBoundingClientRect(), px = x ?? box.left + box.width / 2, py = y ?? box.top;
        tip.style.left = `${Math.max(8, Math.min(innerWidth - r.width - 8, px - r.width / 2))}px`;
        tip.style.top = `${py - r.height - 14 < 8 ? py + 20 : py - r.height - 14}px`;
    }
    const tipOf = event => event.target?.closest?.('[data-tip]');
    for (const type of ['pointermove', 'pointerdown']) document.addEventListener(type, event => { const node = tipOf(event); if (node) showTip(node, event.clientX, event.clientY); else hideTip(); }, { passive: true });
    document.addEventListener('focusin', event => { const node = tipOf(event); if (node) showTip(node); });
    document.addEventListener('focusout', hideTip);
    document.addEventListener('scroll', hideTip, { capture: true, passive: true });
    document.addEventListener('keydown', event => { if (event.key === 'Escape') hideTip(); });
    document.documentElement.addEventListener('pointerleave', hideTip);
})();
