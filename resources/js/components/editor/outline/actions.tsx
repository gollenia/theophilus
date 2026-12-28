import { indentLess, indentMore } from '@codemirror/commands';
import { IndentDecrease, IndentIncrease, Smile } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { IconSelectorDialog } from '@/components/iconSelector/IconSelectorDialog';
import { Button } from '@/components/ui/button';
import type { SourceActionsProps } from '../source-registry';
import { setMarker } from './extensions';

export default function OutlineActions({ view }: SourceActionsProps) {
    const [open, setOpen] = useState(false);
    const { t } = useTranslation('editor');
    return (
        <>
            {[
                { Icon: IndentDecrease, command: indentLess, label: t('outlineLess') },
                { Icon: IndentIncrease, command: indentMore, label: t('outlineMore') },
            ].map(({ Icon, command, label }) => (
                <Button
                    type="button"
                    key={label}
                    size="icon-sm"
                    variant="ghost"
                    title={label}
                    aria-label={label}
                    onClick={() => {
                        if (view.current) {
                            command(view.current);
                            view.current.focus();
                        }
                    }}
                >
                    <Icon />
                </Button>
            ))}
            <IconSelectorDialog
                open={open}
                onOpenChange={setOpen}
                title={t('outlineMarker')}
                description={t('outlineChoose')}
                trigger={
                    <Button
                        type="button"
                        size="icon-sm"
                        variant="ghost"
                        title={t('outlineMarker')}
                        aria-label={t('outlineMarker')}
                    >
                        <Smile />
                    </Button>
                }
                onSelectIcon={(type, icon) => {
                    if (view.current) setMarker(view.current, type === 'emoji' ? icon : `:${icon}:`);
                    setOpen(false);
                    requestAnimationFrame(() => view.current?.focus());
                }}
            />
        </>
    );
}
