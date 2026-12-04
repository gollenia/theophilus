import { CodeBlockPlugin, CodeLinePlugin, CodeSyntaxPlugin } from '@platejs/code-block/react';
import { all, createLowlight } from 'lowlight';
import { Check, Copy } from 'lucide-react';
import { NodeApi, type TCodeBlockElement, type TCodeSyntaxLeaf } from 'platejs';
import { PlateElement, type PlateElementProps, PlateLeaf, type PlateLeafProps, useReadOnly } from 'platejs/react';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import { ButtonGroup } from '@/components/ui/button-group';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const lowlight = createLowlight(all);
const languages = lowlight
    .listLanguages()
    .filter((language) => language !== 'plaintext')
    .sort((a, b) => a.localeCompare(b));

function CodeBlock(props: PlateElementProps<TCodeBlockElement>) {
    const readOnly = useReadOnly();
    const [open, setOpen] = useState(false);
    const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
    const language = props.element.lang || 'plaintext';
    const label = language === 'plaintext' ? 'Klartext' : language === 'xml' ? 'HTML / XML' : language;

    function selectLanguage(next: string) {
        const path = props.editor.api.findPath(props.element);
        if (path) props.editor.tf.setNodes({ lang: next }, { at: path });
        setOpen(false);
    }

    async function copyCode() {
        try {
            await navigator.clipboard.writeText(props.element.children.map((line) => NodeApi.string(line)).join('\n'));
            setCopyStatus('copied');
        } catch {
            setCopyStatus('error');
        }
    }

    return (
        <PlateElement {...props} className="code-block group/code my-3 rounded-md bg-muted">
            <div contentEditable={false} className="flex justify-end px-2 pt-2">
                <ButtonGroup
                    aria-label="Codeblock-Aktionen"
                    className="rounded-md group-hover/code:bg-background/70 group-focus-within/code:bg-background/70"
                >
                    {readOnly ? (
                        <span className="flex h-7 items-center px-2 text-xs text-muted-foreground">{label}</span>
                    ) : (
                        <Popover open={open} onOpenChange={setOpen}>
                            <PopoverTrigger
                                render={
                                    <Button
                                        type="button"
                                        size="sm"
                                        variant="ghost"
                                        aria-label={`Programmiersprache: ${label}`}
                                        aria-expanded={open}
                                        className="h-7 text-xs"
                                    >
                                        {label}
                                    </Button>
                                }
                            />
                            <PopoverContent align="end" className="w-56 gap-0 p-0">
                                <Command>
                                    <CommandInput placeholder="Sprache suchen …" aria-label="Sprache suchen" />
                                    <CommandList className="max-h-64 overflow-y-auto">
                                        <CommandEmpty>Keine Sprache gefunden.</CommandEmpty>
                                        <CommandGroup>
                                            <CommandItem
                                                value="plaintext klartext"
                                                onSelect={() => selectLanguage('plaintext')}
                                            >
                                                Klartext
                                            </CommandItem>
                                            <CommandItem value="html xml markup" onSelect={() => selectLanguage('xml')}>
                                                HTML
                                            </CommandItem>
                                            {languages.map((item) => (
                                                <CommandItem
                                                    key={item}
                                                    value={item}
                                                    onSelect={() => selectLanguage(item)}
                                                >
                                                    {item}
                                                </CommandItem>
                                            ))}
                                        </CommandGroup>
                                    </CommandList>
                                </Command>
                            </PopoverContent>
                        </Popover>
                    )}
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        className="size-7 opacity-0 group-hover/code:opacity-100 group-focus-within/code:opacity-100"
                        aria-label={copyStatus === 'copied' ? 'Code kopiert' : 'Code kopieren'}
                        title="Code kopieren"
                        onClick={() => void copyCode()}
                    >
                        {copyStatus === 'copied' ? <Check /> : <Copy />}
                    </Button>
                </ButtonGroup>
                <span
                    className={copyStatus === 'error' ? 'ml-2 self-center text-xs text-destructive' : 'sr-only'}
                    role="status"
                >
                    {copyStatus === 'copied'
                        ? 'Code kopiert.'
                        : copyStatus === 'error'
                          ? 'Code konnte nicht kopiert werden.'
                          : ''}
                </span>
            </div>
            <pre className="overflow-x-auto px-4 pb-4 font-mono text-sm whitespace-pre">
                <code>{props.children}</code>
            </pre>
        </PlateElement>
    );
}

function CodeLine(props: PlateElementProps) {
    return <PlateElement {...props} as="div" />;
}

function CodeSyntax(props: PlateLeafProps<TCodeSyntaxLeaf>) {
    return <PlateLeaf {...props} className={props.leaf.className} />;
}

export const CodeBlockKit = [
    CodeBlockPlugin.configure({ options: { lowlight }, node: { component: CodeBlock } }),
    CodeLinePlugin.withComponent(CodeLine),
    CodeSyntaxPlugin.withComponent(CodeSyntax),
];
