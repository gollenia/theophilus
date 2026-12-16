(() => {
    const icon = document.getElementById('application-favicon');
    if (!icon || !window.matchMedia) return;

    const theme = window.matchMedia('(prefers-color-scheme: dark)');
    const updateFavicon = () => {
        if (icon.dataset.documentFavicon === 'true') return;
        icon.href = theme.matches ? '/favicon-hell.svg?v=2' : '/favicon.svg?v=6';
    };

    theme.addEventListener('change', updateFavicon);
    document.addEventListener('theophilus:refresh-favicon', updateFavicon);
    updateFavicon();
})();
