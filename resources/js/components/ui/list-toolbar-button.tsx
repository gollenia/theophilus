'use client';

import { ListStyleType, someList, toggleList } from '@platejs/list';
import { useIndentTodoToolBarButton, useIndentTodoToolBarButtonState } from '@platejs/list/react';
import { List, ListOrdered, ListTodoIcon } from 'lucide-react';
import { useEditorRef, useEditorSelector } from 'platejs/react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';

import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

import { ToolbarButton, ToolbarSplitButton, ToolbarSplitButtonPrimary, ToolbarSplitButtonSecondary } from './toolbar';

export function BulletedListToolbarButton() {
    const { t: tEditor } = useTranslation('editor');

    const editor = useEditorRef();
    const [open, setOpen] = React.useState(false);

    const pressed = useEditorSelector(
        (editor) => someList(editor, [ListStyleType.Disc, ListStyleType.Circle, ListStyleType.Square]),
        [],
    );

    return (
        <ToolbarSplitButton pressed={open}>
            <ToolbarSplitButtonPrimary
                aria-label={tEditor('toggleBulletList')}
                aria-pressed={pressed}
                className="data-[state=on]:bg-accent data-[state=on]:text-accent-foreground"
                onClick={() => {
                    toggleList(editor, {
                        listStyleType: ListStyleType.Disc,
                    });
                }}
                data-state={pressed ? 'on' : 'off'}
            >
                <List className="size-4" />
            </ToolbarSplitButtonPrimary>

            <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
                <DropdownMenuTrigger
                    render={<ToolbarSplitButtonSecondary aria-label={tEditor('bulletListOptions')} />}
                />

                <DropdownMenuContent align="start" alignOffset={-32}>
                    <DropdownMenuGroup>
                        <DropdownMenuItem
                            onClick={() =>
                                toggleList(editor, {
                                    listStyleType: ListStyleType.Disc,
                                })
                            }
                        >
                            <div className="flex items-center gap-2">
                                <div className="size-2 rounded-full border border-current bg-current" />
                                {tEditor('bulletDefault')}
                            </div>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            onClick={() =>
                                toggleList(editor, {
                                    listStyleType: ListStyleType.Circle,
                                })
                            }
                        >
                            <div className="flex items-center gap-2">
                                <div className="size-2 rounded-full border border-current" />
                                {tEditor('bulletCircle')}
                            </div>
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            onClick={() =>
                                toggleList(editor, {
                                    listStyleType: ListStyleType.Square,
                                })
                            }
                        >
                            <div className="flex items-center gap-2">
                                <div className="size-2 border border-current bg-current" />
                                {tEditor('bulletSquare')}
                            </div>
                        </DropdownMenuItem>
                    </DropdownMenuGroup>
                </DropdownMenuContent>
            </DropdownMenu>
        </ToolbarSplitButton>
    );
}

export function NumberedListToolbarButton() {
    const { t: tEditor } = useTranslation('editor');

    const editor = useEditorRef();
    const [open, setOpen] = React.useState(false);

    const pressed = useEditorSelector(
        (editor) =>
            someList(editor, [
                ListStyleType.Decimal,
                ListStyleType.LowerAlpha,
                ListStyleType.UpperAlpha,
                ListStyleType.LowerRoman,
                ListStyleType.UpperRoman,
            ]),
        [],
    );

    return (
        <ToolbarSplitButton pressed={open}>
            <ToolbarSplitButtonPrimary
                aria-label={tEditor('toggleNumberedList')}
                aria-pressed={pressed}
                className="data-[state=on]:bg-accent data-[state=on]:text-accent-foreground"
                onClick={() =>
                    toggleList(editor, {
                        listStyleType: ListStyleType.Decimal,
                    })
                }
                data-state={pressed ? 'on' : 'off'}
            >
                <ListOrdered className="size-4" />
            </ToolbarSplitButtonPrimary>

            <DropdownMenu open={open} onOpenChange={setOpen} modal={false}>
                <DropdownMenuTrigger
                    render={<ToolbarSplitButtonSecondary aria-label={tEditor('numberedListOptions')} />}
                />

                <DropdownMenuContent align="start" alignOffset={-32}>
                    <DropdownMenuGroup>
                        <DropdownMenuItem
                            onClick={() =>
                                toggleList(editor, {
                                    listStyleType: ListStyleType.Decimal,
                                })
                            }
                        >
                            {tEditor('decimal123')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            onClick={() =>
                                toggleList(editor, {
                                    listStyleType: ListStyleType.LowerAlpha,
                                })
                            }
                        >
                            {tEditor('lowercaseLettersABC')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            onClick={() =>
                                toggleList(editor, {
                                    listStyleType: ListStyleType.UpperAlpha,
                                })
                            }
                        >
                            {tEditor('uppercaseLettersABC')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            onClick={() =>
                                toggleList(editor, {
                                    listStyleType: ListStyleType.LowerRoman,
                                })
                            }
                        >
                            {tEditor('lowercaseRomanIIiIii')}
                        </DropdownMenuItem>
                        <DropdownMenuItem
                            onClick={() =>
                                toggleList(editor, {
                                    listStyleType: ListStyleType.UpperRoman,
                                })
                            }
                        >
                            {tEditor('uppercaseRomanIIiIii')}
                        </DropdownMenuItem>
                    </DropdownMenuGroup>
                </DropdownMenuContent>
            </DropdownMenu>
        </ToolbarSplitButton>
    );
}

export function TodoListToolbarButton(props: React.ComponentProps<typeof ToolbarButton>) {
    const state = useIndentTodoToolBarButtonState({ nodeType: 'todo' });
    const { props: buttonProps } = useIndentTodoToolBarButton(state);

    return (
        <ToolbarButton {...props} {...buttonProps} tooltip="Todo">
            <ListTodoIcon />
        </ToolbarButton>
    );
}
