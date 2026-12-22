import { CodeBlockPlugin, CodeLinePlugin, CodeSyntaxPlugin } from '@platejs/code-block/react';
import { all, createLowlight } from 'lowlight';
import { Check, Copy } from 'lucide-react';
import { NodeApi, type TCodeBlockElement, type TCodeSyntaxLeaf } from 'platejs';
import { PlateElement, type PlateElementProps, PlateLeaf, type PlateLeafProps, useReadOnly } from 'platejs/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { BlockEditToolbar } from '@/components/editor/block-edit-toolbar';
import { Button } from '@/components/ui/button';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';

const lowlight = createLowlight(all);
const languages = lowlight
    .listLanguages()
    .filter((language) => language !== 'plaintext')
    .sort((a, b) => a.localeCompare(b));

function CodeBlock(props: PlateElementProps<TCodeBlockElement>) {
    const { t: tEditor } = useTranslation('editor');

    const readOnly = useReadOnly();
    const [open, setOpen] = useState(false);
    const [copyStatus, setCopyStatus] = useState<'idle' | 'copied' | 'error'>('idle');
    const language = props.element.lang || 'plaintext';
    const label = language === 'plaintext' ? tEditor('plainText') : language === 'xml' ? 'HTML / XML' : language;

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
        <PlateElement {...props} className="code-block my-3 rounded-md bg-muted">
            <BlockEditToolbar
                actionLabel="Codeblock-Aktionen"
                active={open}
                actions={
                    <>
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
                                            aria-label={tEditor('programmingLanguage', { label })}
                                            aria-expanded={open}
                                            className="h-7 text-xs"
                                        >
                                            {label}
                                        </Button>
                                    }
                                />
                                <PopoverContent align="end" className="w-56 gap-0 p-0">
                                    <Command>
                                        <CommandInput
                                            placeholder={tEditor('searchLanguages')}
                                            aria-label={tEditor('searchCodeLanguage')}
                                        />
                                        <CommandList className="max-h-64 overflow-y-auto">
                                            <CommandEmpty>{tEditor('noLanguageFound')}</CommandEmpty>
                                            <CommandGroup>
                                                <CommandItem
                                                    value="plaintext klartext"
                                                    onSelect={() => selectLanguage('plaintext')}
                                                >
                                                    {tEditor('plainText')}
                                                </CommandItem>
                                                <CommandItem
                                                    value="html xml markup"
                                                    onSelect={() => selectLanguage('xml')}
                                                >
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
                            className="size-7"
                            aria-label={copyStatus === 'copied' ? tEditor('codeCopied') : tEditor('copyCode')}
                            title={tEditor('copyCode')}
                            onClick={() => void copyCode()}
                        >
                            {copyStatus === 'copied' ? <Check /> : <Copy />}
                        </Button>
                        <span
                            className={copyStatus === 'error' ? 'px-2 self-center text-xs text-destructive' : 'sr-only'}
                            role="status"
                        >
                            {copyStatus === 'copied'
                                ? tEditor('codeKopiert')
                                : copyStatus === 'error'
                                  ? tEditor('couldNotCopyCode')
                                  : ''}
                        </span>
                    </>
                }
            >
                <pre className="overflow-x-auto p-4 font-mono text-sm whitespace-pre">
                    <code>{props.children}</code>
                </pre>
            </BlockEditToolbar>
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
