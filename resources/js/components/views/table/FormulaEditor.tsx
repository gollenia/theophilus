import { useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import type { CollectionProperty } from './types';

export function FormulaEditor({
    value,
    onChange,
    properties,
    error,
}: {
    value: string;
    onChange: (value: string) => void;
    properties: CollectionProperty[];
    error?: string | null;
}) {
    const input = useRef<HTMLTextAreaElement>(null);
    function insert(text: string) {
        const start = input.current?.selectionStart ?? value.length;
        const end = input.current?.selectionEnd ?? start;
        onChange(value.slice(0, start) + text + value.slice(end));
        requestAnimationFrame(() => {
            input.current?.focus();
            input.current?.setSelectionRange(start + text.length, start + text.length);
        });
    }
    return (
        <div className="grid gap-3">
            <Label className="text-sm font-medium" htmlFor="formula-expression">
                Formel
            </Label>
            <textarea
                ref={input}
                id="formula-expression"
                className="min-h-24 w-full rounded-md border bg-background px-3 py-2 font-mono text-sm"
                value={value}
                onChange={(event) => onChange(event.target.value)}
                onKeyDown={(event) => {
                    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                        event.preventDefault();
                        event.currentTarget.form?.requestSubmit();
                    }
                }}
                placeholder="z. B. avg(prop(1), 10)"
                aria-invalid={!!error}
                aria-describedby={error ? 'formula-error' : undefined}
            />
            {error && (
                <p id="formula-error" role="alert" className="text-sm text-destructive">
                    {error}
                </p>
            )}
            <div>
                <p className="mb-1 text-sm font-medium">Eigenschaft einfügen</p>
                <div className="flex max-h-28 flex-wrap gap-1 overflow-auto">
                    {properties.length ? (
                        properties.map((property) => (
                            <Button
                                key={property.id}
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => insert(`prop(${property.id})`)}
                            >
                                {property.name}
                            </Button>
                        ))
                    ) : (
                        <p className="text-sm text-muted-foreground">Keine Eigenschaften verfügbar.</p>
                    )}
                </div>
            </div>
            <div className="space-y-1 text-sm text-muted-foreground">
                <p className="font-medium text-foreground">Funktionen und Operatoren</p>
                <p>
                    <code>avg(a, b)</code> Durchschnitt · <code>median(a, b)</code> Median · <code>min(a, b)</code> /{' '}
                    <code>max(a, b)</code>
                </p>
                <p>
                    <code>has_value(ID)</code> prüft, ob eine Eigenschaft gefüllt ist. Beispiel:{' '}
                    <code>has_value(1) ? prop(1) : 0</code>
                </p>
                <p>
                    <code>+ - * / %</code>, Vergleiche wie <code>&gt;=</code>, <code>and</code>, <code>or</code>, Text
                    verbinden mit <code>~</code>. Texte in Anführungszeichen setzen.
                </p>
            </div>
        </div>
    );
}
