const printableCss = `@page{size:A4;margin:16mm}html,body{background:#fff!important;color:#111!important}body{margin:0}.print-document{max-width:none!important;padding:0!important;color:#111!important;background:#fff!important}.print-document *{overflow:visible!important}.print-document img,.print-document svg{max-width:100%!important;height:auto}.print-document table{max-width:100%}.print-document figure,.print-document tr{break-inside:avoid}`;

function blobUrl(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () =>
            typeof reader.result === 'string'
                ? resolve(reader.result)
                : reject(new Error('Ressource konnte nicht gelesen werden.'));
        reader.onerror = () => reject(new Error('Ressource konnte nicht gelesen werden.'));
        reader.readAsDataURL(blob);
    });
}

/** Copy already-rendered content and same-origin assets into a network-independent HTML document. */
export async function makePdfSnapshot(root: HTMLElement, signal: AbortSignal): Promise<string> {
    const cache = new Map<string, Promise<string>>();
    function inlineResource(input: string, base: string): Promise<string> {
        const address = new URL(input, base);
        if (address.protocol === 'data:') return Promise.resolve(address.href);
        if (address.origin !== window.location.origin || !['http:', 'https:', 'blob:'].includes(address.protocol)) {
            return Promise.reject(new Error('Eine externe Ressource kann für den PDF-Export nicht geladen werden.'));
        }
        const existing = cache.get(address.href);
        if (existing) return existing;
        const resource = fetch(address.href, { credentials: 'same-origin', signal })
            .then((response) => {
                if (!response.ok) throw new Error('Eine Ressource konnte für den PDF-Export nicht geladen werden.');
                return response.blob();
            })
            .then(blobUrl);
        cache.set(address.href, resource);
        return resource;
    }
    async function inlineCss(css: string, base: string): Promise<string> {
        const matches = [...css.matchAll(/url\(\s*(['"]?)(.*?)\1\s*\)/gi)];
        const values = await Promise.all(
            matches.map(async (match) => {
                const raw = match[2].trim();
                if (!raw || raw.startsWith('#')) return match[0];
                const address = new URL(raw, base);
                if (address.protocol !== 'data:' && address.origin !== window.location.origin) return 'url("")';
                return `url("${await inlineResource(raw, base)}")`;
            }),
        );
        let output = '';
        let offset = 0;
        matches.forEach((match, index) => {
            output += css.slice(offset, match.index) + values[index];
            offset = match.index + match[0].length;
        });
        return output + css.slice(offset);
    }
    const styles = await Promise.all(
        Array.from(document.styleSheets).map(async (sheet) => {
            if (sheet.href && new URL(sheet.href, window.location.href).origin !== window.location.origin) return '';
            const css = Array.from(sheet.cssRules, (rule) => rule.cssText).join('\n');
            return inlineCss(css, sheet.href ?? window.location.href);
        }),
    );
    const clone = root.cloneNode(true) as HTMLElement;
    clone.querySelectorAll('script, iframe, audio, video, object, embed').forEach((node) => {
        node.remove();
    });
    const originals = Array.from(root.querySelectorAll('canvas'));
    Array.from(clone.querySelectorAll('canvas')).forEach((canvas, index) => {
        const image = document.createElement('img');
        image.src = originals[index].toDataURL('image/png');
        image.width = canvas.width;
        image.height = canvas.height;
        image.style.cssText = canvas.style.cssText;
        image.className = canvas.className;
        canvas.replaceWith(image);
    });
    await Promise.all(
        Array.from(clone.querySelectorAll('img')).map(async (image) => {
            const source = image.getAttribute('src');
            image.removeAttribute('srcset');
            if (source) image.setAttribute('src', await inlineResource(source, window.location.href));
        }),
    );
    await Promise.all(
        Array.from(clone.querySelectorAll('svg image')).map(async (image) => {
            const href = image.getAttribute('href') ?? image.getAttribute('xlink:href');
            if (href && !href.startsWith('data:') && !href.startsWith('#')) {
                const value = await inlineResource(href, window.location.href);
                image.setAttribute('href', value);
                image.removeAttribute('xlink:href');
            }
        }),
    );
    const css = [...styles, printableCss].join('\n').replace(/<\/style/gi, '<\\/style');
    return `<!doctype html><html lang="de"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src data:; style-src 'unsafe-inline'; font-src data:"><style>${css}</style></head><body>${clone.outerHTML}</body></html>`;
}
