import { Suspense, useCallback, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { WorkspaceBottomPanel } from '@/components/workspace/WorkspaceBottomPanel';
import { createCodeEditor } from './code-editor';
import { SourceToolbar } from './SourceToolbar';
import type { SourceBlock, SourceDefinition } from './source-registry';

export function SourceEditor({
    source,
    onClose,
}: {
    source: SourceBlock & { definition: SourceDefinition };
    onClose: () => void;
}) {
    const { t } = useTranslation('editor');
    const input = useRef<HTMLDivElement>(null);
    const { editor, element } = source;
    const { field: property, icon: Icon, actions: Actions, toolbar } = source.definition;
    const [tools, setTools] = useState(() => toolbar?.(element));
    const label = source.definition.label(t);
    const { language, placeholder: hint } = source.definition.syntax(element, t);
    const actionKey = useMemo(
        () => String(element.id ?? editor.api.findPath(element)?.join('.') ?? element.type),
        [editor, element],
    );
    const view = useRef<ReturnType<typeof createCodeEditor> | null>(null);

    const target = useRef<ReturnType<typeof editor.api.pathRef> | null>(null);

    const current = useCallback(() => {
        const path = target.current?.current;
        const node = path && editor.api.node<SourceBlock['element']>(path)?.[0];
        return node && node.type === element.type && node.id === element.id ? node : null;
    }, [editor, element]);

    const update = useCallback(
        (fields: Partial<SourceBlock['element']>) => {
            const at = target.current?.current;
            const node = current();
            if (!at || !node || editor.api.isReadOnly()) return false;
            editor.tf.setNodes(fields, { at });
            if (toolbar && !(property in fields)) setTools(toolbar({ ...node, ...fields }));
            return true;
        },
        [editor, current, toolbar, property],
    );

    useLayoutEffect(() => {
        setTools(toolbar?.(element));
        const field = input.current;
        const path = editor.api.findPath(element);
        if (!field || !path) return;
        const ref = editor.api.pathRef(path);
        target.current = ref;
        const cm = createCodeEditor(field, language, label, hint, String(element[property] ?? ''), (value) =>
            update({ [property]: value }),
        );
        view.current = cm;
        cm.focus();

        // Leave the document's scroll position alone when the preview is already visible.
        const reveal = () => {
            const node = ref.current && editor.api.node<SourceBlock['element']>(ref.current)?.[0];
            const preview = node && editor.api.toDOMNode(node);
            if (!preview) return;
            const rect = preview.getBoundingClientRect();
            const top = (window.visualViewport?.offsetTop ?? 0) + 72;
            const bottom = field.getBoundingClientRect().top - 60;
            if (bottom <= top) return;
            if (rect.top < top || rect.bottom > bottom) {
                window.scrollBy(0, rect.top - top - Math.max(0, (bottom - top - rect.height) / 2));
            }
        };
        const observer = new ResizeObserver(reveal);
        observer.observe(field);
        return () => {
            observer.disconnect();
            cm.destroy();
            view.current = null;
            ref.unref();
            target.current = null;
        };
    }, [editor, element, property, language, label, hint, update, toolbar]);

    return (
        <WorkspaceBottomPanel
            title={label}
            icon={<Icon />}
            toolbar={tools && <SourceToolbar key={actionKey} tools={tools} view={view} />}
            actions={
                Actions && (
                    <Suspense fallback={null}>
                        <Actions key={actionKey} element={element} view={view} update={update} />
                    </Suspense>
                )
            }
            onClose={() => {
                const node = current();
                if (node)
                    editor.api
                        .toDOMNode(node)
                        ?.querySelector<HTMLButtonElement>('button:last-of-type')
                        ?.focus({ preventScroll: true });
                onClose();
            }}
        >
            <div ref={input} className="min-h-0 flex-1 overflow-hidden" />
        </WorkspaceBottomPanel>
    );
}
