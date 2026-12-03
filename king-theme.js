/* Claro, escuro ou seguir o aparelho. Roda antes da página aparecer, para não piscar. */
(() => {
    const KEY = 'kingMasterTheme', MODES = ['light', 'dark', 'auto'], root = document.documentElement;
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    let mode = 'light';
    try { mode = localStorage.getItem(KEY) || 'light'; } catch { /* armazenamento bloqueado: fica no claro */ }
    if (!MODES.includes(mode)) mode = 'light';
    const resolved = () => mode === 'auto' ? (media.matches ? 'dark' : 'light') : mode;
    function apply() {
        root.setAttribute('data-theme', resolved());
        window.dispatchEvent(new CustomEvent('king-theme', { detail: { mode, theme: resolved() } }));
    }
    function set(next) {
        if (!MODES.includes(next)) return;
        mode = next;
        try { localStorage.setItem(KEY, mode); } catch { /* vale só nesta visita */ }
        apply();
    }
    media.addEventListener('change', () => { if (mode === 'auto') apply(); });
    window.KingTheme = { get: () => mode, resolved, set, toggle: () => set(resolved() === 'dark' ? 'light' : 'dark') };
    apply();
})();
