import { Link, usePage } from '@inertiajs/react';
import { createSlatePlugin } from 'platejs';
import { createPlatePlugin, PlateElement, type PlateElementProps } from 'platejs/react';
import { SlateElement, type SlateElementProps } from 'platejs/static';
import { CoverFocalImage } from '@/components/article/CoverFocalImage';
import { articleNavigationProps } from '@/components/workspace/navigationPath';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { show as showArticle } from '@/routes/articles';
import { show as showCover } from '@/routes/articles/cover-image';

interface ChildArticle {
    id: number;
    title: string;
    summary: string | null;
    has_cover: boolean;
    cover_focus_x?: number | null;
    cover_focus_y?: number | null;
    updated_at: string | null;
}

function ChildPageCards() {
    const { component, props } = usePage<{ workspace: WorkspaceSummary; childArticles?: ChildArticle[] }>();
    const children = props.childArticles ?? [];

    if (children.length === 0) {
        return (
            <p className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
                Keine Unterseiten vorhanden.
            </p>
        );
    }

    return (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {children.map((child) => (
                <Link
                    key={child.id}
                    href={showArticle({ workspace: props.workspace, article: child.id })}
                    only={articleNavigationProps(component, props.workspace.id, props.workspace.id)}
                    className="overflow-hidden rounded-lg border bg-card text-card-foreground transition-colors hover:bg-accent/50"
                >
                    {child.has_cover && (
                        <CoverFocalImage
                            alt=""
                            className="aspect-video w-full object-cover"
                            focusX={child.cover_focus_x}
                            focusY={child.cover_focus_y}
                            src={showCover.url(
                                { workspace: props.workspace, article: child.id },
                                { query: { v: child.updated_at ?? '' } },
                            )}
                        />
                    )}
                    <div className="space-y-1 p-4">
                        <p className="font-medium">{child.title || 'Unbenannt'}</p>
                        {child.summary && (
                            <p className="whitespace-pre-wrap text-sm text-muted-foreground">{child.summary}</p>
                        )}
                    </div>
                </Link>
            ))}
        </div>
    );
}

function ChildPagesElement(props: PlateElementProps) {
    return (
        <PlateElement {...props} className="my-3">
            <div contentEditable={false}>
                <ChildPageCards />
            </div>
            {props.children}
        </PlateElement>
    );
}

function StaticChildPagesElement(props: SlateElementProps) {
    return (
        <SlateElement {...props} className="my-3">
            <ChildPageCards />
            {props.children}
        </SlateElement>
    );
}

export const ChildPagesKit = [
    createPlatePlugin({ key: 'child_pages', node: { isElement: true, isVoid: true } }).withComponent(ChildPagesElement),
];
export const BaseChildPagesKit = [
    createSlatePlugin({ key: 'child_pages', node: { isElement: true, isVoid: true } }).withComponent(
        StaticChildPagesElement,
    ),
];
