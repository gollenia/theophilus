import { ExternalLink } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export function TitleCell({ title, articleUrl }: { title: string; articleUrl: string }) {
    return <div className="flex h-full items-center gap-1"><span className="min-w-0 flex-1 truncate">{title || 'Unbenannt'}</span><Button aria-label="Eintrag öffnen" asChild size="icon-xs" variant="ghost"><a href={articleUrl}><ExternalLink /></a></Button></div>;
}

export function TitleEditor({ title, onSave, onClose }: { title: string; onSave: (title: string) => void; onClose: (save?: boolean) => void }) {
    const [value, setValue] = useState(title);
    const input = useRef<HTMLInputElement>(null);
    useEffect(() => input.current?.focus(), []);

    return <Input ref={input} className="h-full w-full rounded-none border-0 shadow-none focus-visible:ring-0" value={value} onChange={(event) => setValue(event.target.value)} onBlur={() => { onSave(value); onClose(); }} onKeyDown={(event) => { if (event.key === 'Enter') { event.preventDefault(); onSave(value); onClose(); } if (event.key === 'Escape') { event.preventDefault(); onClose(false); } }} />;
}
