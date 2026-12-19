import { cn } from 'cn';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';

export function CodeEditor({
    id,
    value,
    onChange,
    highlight,
    placeholder,
    className,
}: {
    id: string;
    value: string;
    onChange: (value: string) => void;
    highlight: (source: string) => ReactNode;
    placeholder?: string;
    className?: string;
}) {
    // Plate publishes node changes after React restores controlled inputs.
    // Echo edits immediately so the browser keeps the caret and selection.
    const [text, setText] = useState(value);
    useLayoutEffect(() => {
        setText(value);
    }, [value]);

    const highlightRef = useRef<HTMLPreElement>(null);

    return (
        <div
            className={cn(
                'relative min-h-0 overflow-hidden rounded-md border border-input bg-background font-mono text-sm leading-6 shadow-xs focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50',
                className,
            )}
        >
            <pre
                ref={highlightRef}
                aria-hidden="true"
                className="pointer-events-none absolute top-0 left-0 m-0 min-w-full w-max whitespace-pre p-3 font-mono text-sm leading-6 text-inherit"
            >
                {highlight(text)}
                {'\n'}
            </pre>
            <textarea
                id={id}
                value={text}
                onChange={(event) => {
                    const next = event.currentTarget.value;
                    setText(next);
                    onChange(next);
                }}
                onScroll={(event) => {
                    if (highlightRef.current)
                        highlightRef.current.style.transform = `translate(${-event.currentTarget.scrollLeft}px, ${-event.currentTarget.scrollTop}px)`;
                }}
                placeholder={placeholder}
                spellCheck={false}
                wrap="off"
                className="absolute inset-0 size-full resize-none overflow-auto whitespace-pre border-0 bg-transparent p-3 font-mono text-sm leading-6 text-transparent caret-foreground outline-none placeholder:text-muted-foreground"
            />
        </div>
    );
}
