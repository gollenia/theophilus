const themeChangeEvent = 'theophilus:theme-change';

export function isDarkMode(): boolean {
    return document.documentElement.classList.contains('dark');
}

export function setDarkMode(dark: boolean): void {
    document.documentElement.classList.toggle('dark', dark);
    window.dispatchEvent(new Event(themeChangeEvent));
}

export function subscribeToThemeChanges(callback: () => void): () => void {
    window.addEventListener(themeChangeEvent, callback);
    return () => window.removeEventListener(themeChangeEvent, callback);
}

export function initializeTheme(): () => void {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const applySystemTheme = () => setDarkMode(media.matches);
    applySystemTheme();
    media.addEventListener('change', applySystemTheme);
    return () => media.removeEventListener('change', applySystemTheme);
}
