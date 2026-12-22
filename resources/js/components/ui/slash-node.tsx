import type { LucideIcon } from 'lucide-react';
import type { TComboboxInputElement } from 'platejs';
import { PlateElement, type PlateElementProps } from 'platejs/react';
import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { blockMenu } from '@/components/editor/block-menu';
import { SlashActions } from '@/components/editor/slash-actions-context';
import {
    InlineCombobox,
    InlineComboboxContent,
    InlineComboboxEmpty,
    InlineComboboxGroup,
    InlineComboboxGroupLabel,
    InlineComboboxInput,
    InlineComboboxItem,
} from './inline-combobox';

function MarkdownHint({ children, description }: { children: string; description: string }) {
    return (
        <span className="ml-auto pl-2 font-mono text-xs text-muted-foreground">
            <span aria-hidden="true">{children}</span>
            <span className="sr-only">{description}</span>
        </span>
    );
}

function ItemIcon({ icon: Icon }: { icon: LucideIcon }) {
    return <Icon aria-hidden="true" className="mr-2 size-4 shrink-0 text-muted-foreground" />;
}

export function SlashInputElement(props: PlateElementProps<TComboboxInputElement>) {
    const { t: tEditor } = useTranslation('editor');

    const { editor, element } = props;
    const actions = useContext(SlashActions);
    return (
        <PlateElement {...props} as="span">
            <InlineCombobox element={element} trigger="/">
                <InlineComboboxInput />
                <InlineComboboxContent className="[&_[role=option]]:h-9">
                    <InlineComboboxEmpty>{tEditor('noResults')}</InlineComboboxEmpty>

                    {blockMenu(editor, actions, tEditor).map((group) => (
                        <InlineComboboxGroup key={group.label}>
                            <InlineComboboxGroupLabel>{group.label}</InlineComboboxGroupLabel>
                            {group.items.map(({ value, label, icon, keywords, hint, run }) => (
                                <InlineComboboxItem
                                    key={value}
                                    value={value}
                                    label={label}
                                    keywords={keywords}
                                    onClick={run}
                                >
                                    <ItemIcon icon={icon} />
                                    {label}
                                    {hint && (
                                        <MarkdownHint
                                            description={
                                                hint === '---'
                                                    ? tEditor('markdownThreeHyphens')
                                                    : tEditor('markdownSpace', { hint })
                                            }
                                        >
                                            {hint}
                                        </MarkdownHint>
                                    )}
                                </InlineComboboxItem>
                            ))}
                        </InlineComboboxGroup>
                    ))}
                </InlineComboboxContent>
            </InlineCombobox>
            {props.children}
        </PlateElement>
    );
}
