'use client';

import { flip, offset, type UseVirtualFloatingOptions } from '@platejs/floating';
import { getLinkAttributes } from '@platejs/link';
import {
    FloatingLinkUrlInput,
    type LinkFloatingToolbarState,
    LinkPlugin,
    submitFloatingLink,
    useFloatingLinkEdit,
    useFloatingLinkEditState,
    useFloatingLinkInsert,
    useFloatingLinkInsertState,
} from '@platejs/link/react';
import { cva } from 'class-variance-authority';
import { ExternalLink, FileSearch, Link, Text, Unlink } from 'lucide-react';
import type { TLinkElement } from 'platejs';
import { KEYS } from 'platejs';
import { useEditorRef, useEditorSelection, usePluginOption } from 'platejs/react';
import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { SlashActions } from '@/components/editor/slash-actions-context';
import { buttonVariants } from '@/components/ui/button';
import { Separator } from '@/components/ui/separator';

const popoverVariants = cva(
    'z-50 w-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md outline-hidden',
);

const inputVariants = cva(
    'flex h-[28px] w-full rounded-md border-none bg-transparent px-1.5 py-1 text-base placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-transparent md:text-sm',
);

export function LinkFloatingToolbar({ state }: { state?: LinkFloatingToolbarState }) {
    const { t: tEditor } = useTranslation('editor');

    const editor = useEditorRef();
    const actions = React.useContext(SlashActions);
    const [error, setError] = React.useState(false);
    const mode = usePluginOption(LinkPlugin, 'mode');
    // biome-ignore lint/correctness/useExhaustiveDependencies: Clear the error when the link toolbar changes mode.
    React.useEffect(() => setError(false), [mode]);
    const activeCommentId = usePluginOption({ key: KEYS.comment }, 'activeId');
    const activeSuggestionId = usePluginOption({ key: KEYS.suggestion }, 'activeId');

    const floatingOptions: UseVirtualFloatingOptions = React.useMemo(
        () => ({
            middleware: [
                offset(8),
                flip({
                    fallbackPlacements: ['bottom-end', 'top-start', 'top-end'],
                    padding: 12,
                }),
            ],
            placement: activeSuggestionId || activeCommentId ? 'top-start' : 'bottom-start',
        }),
        [activeCommentId, activeSuggestionId],
    );

    const insertState = useFloatingLinkInsertState({
        ...state,
        floatingOptions: {
            ...floatingOptions,
            ...state?.floatingOptions,
        },
    });
    const { hidden, props: insertProps, ref: insertRef, textInputProps } = useFloatingLinkInsert(insertState);

    const editState = useFloatingLinkEditState({
        ...state,
        floatingOptions: {
            ...floatingOptions,
            ...state?.floatingOptions,
        },
    });
    const { editButtonProps, props: editProps, ref: editRef, unlinkButtonProps } = useFloatingLinkEdit(editState);
    if (hidden) return null;

    function applyLink() {
        setError(!submitFloatingLink(editor));
    }

    const input = (
        <form
            className="flex w-[330px] flex-col"
            onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.nativeEvent.isComposing) event.stopPropagation();
            }}
            onSubmit={(event) => {
                event.preventDefault();
                event.stopPropagation();
                applyLink();
            }}
        >
            <div className="flex items-center">
                <div className="flex items-center pr-1 pl-2 text-muted-foreground">
                    <Link className="size-4" />
                </div>

                <FloatingLinkUrlInput className={inputVariants()} placeholder={tEditor('enterUrl')} data-plate-focus />
            </div>
            {actions.canSearchPages && (
                <button
                    type="button"
                    className={buttonVariants({ size: 'sm', variant: 'ghost' })}
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                        actions.openReference(true);
                        editor.getApi(LinkPlugin).floatingLink.hide();
                    }}
                >
                    <FileSearch aria-hidden="true" /> {tEditor('searchPages')}
                </button>
            )}
            <Separator className="my-1" />
            <div className="flex items-center">
                <div className="flex items-center pr-1 pl-2 text-muted-foreground">
                    <Text className="size-4" />
                </div>
                <input
                    className={inputVariants()}
                    placeholder={tEditor('displayText')}
                    data-plate-focus
                    {...textInputProps}
                />
            </div>
            {error && (
                <p role="alert" className="px-2 py-1 text-xs text-destructive">
                    {tEditor('enterAValidUrl')}
                </p>
            )}
            <button
                type="submit"
                className={buttonVariants({ size: 'sm', variant: 'secondary' })}
                onMouseDown={(event) => event.preventDefault()}
            >
                {tEditor('apply')}
            </button>
        </form>
    );

    const editContent = editState.isEditing ? (
        input
    ) : (
        <div className="box-content flex items-center">
            <button className={buttonVariants({ size: 'sm', variant: 'ghost' })} type="button" {...editButtonProps}>
                {tEditor('editLink')}
            </button>

            <Separator orientation="vertical" />

            <LinkOpenButton />

            <Separator orientation="vertical" />

            <button
                className={buttonVariants({
                    size: 'sm',
                    variant: 'ghost',
                })}
                type="button"
                {...unlinkButtonProps}
            >
                <Unlink width={18} />
            </button>
        </div>
    );

    return (
        <>
            <div ref={insertRef} className={popoverVariants()} {...insertProps}>
                {mode === 'insert' && input}
            </div>

            <div ref={editRef} className={popoverVariants()} {...editProps} hidden={!editState.isEditing}>
                {editContent}
            </div>
        </>
    );
}

function LinkOpenButton() {
    const { t: tEditor } = useTranslation('editor');

    const editor = useEditorRef();
    const selection = useEditorSelection();

    // biome-ignore lint/correctness/useExhaustiveDependencies: Editor selection changes which link is active.
    const attributes = React.useMemo(
        () => {
            const entry = editor.api.node<TLinkElement>({
                match: { type: editor.getType(KEYS.link) },
            });
            if (!entry) {
                return {};
            }
            const [element] = entry;
            return getLinkAttributes(editor, element);
        },
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [editor, selection],
    );

    if (!attributes.href) return null;

    return (
        <a
            {...attributes}
            href={attributes.href}
            className={buttonVariants({
                size: 'sm',
                variant: 'ghost',
            })}
            aria-label={tEditor('openLinkInNewTab')}
            target="_blank"
            rel="noopener noreferrer"
        >
            <ExternalLink width={18} />
        </a>
    );
}
