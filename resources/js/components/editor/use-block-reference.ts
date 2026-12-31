import type { TElement } from 'platejs';
import { useEffect, useState } from 'react';
import { articleReferenceBlockUrl } from '@/components/editor/article-reference-routes';
import { parseBlockLink } from '@/components/editor/block-link';
import { backgroundSignal } from '@/lib/backgroundSignal';

export type BlockReferenceResult = { block: TElement; title: string; workspace: string; article: number };

export function useBlockReference(url: string, enabled = true) {
    const [response, setResponse] = useState<{ url: string; result: BlockReferenceResult } | null>(null);
    const [failedUrl, setFailedUrl] = useState<string | null>(null);
    useEffect(() => {
        const reference = parseBlockLink(url);
        setResponse(null);
        setFailedUrl(enabled && url && !reference ? url : null);
        if (!enabled || !reference) return;
        const controller = new AbortController();
        fetch(articleReferenceBlockUrl(reference), {
            headers: { Accept: 'application/json' },
            signal: backgroundSignal(controller.signal),
        })
            .then((response) => {
                if (!response.ok) throw new Error();
                return response.json();
            })
            .then((data: BlockReferenceResult) => {
                if (!controller.signal.aborted) setResponse({ url, result: data });
            })
            .catch(() => {
                if (!controller.signal.aborted) setFailedUrl(url);
            });
        return () => controller.abort();
    }, [url, enabled]);
    return { result: enabled && response?.url === url ? response.result : null, failed: enabled && failedUrl === url };
}
