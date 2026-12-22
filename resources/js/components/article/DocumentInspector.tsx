import { FileText, Image, Settings2 } from 'lucide-react';
import type { Value } from 'platejs';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { ArticleCoverInspector } from '@/components/article/ArticleCoverInspector';
import { ArticleSummaryEditor } from '@/components/article/ArticleSummaryEditor';
import { DocumentInformation } from '@/components/article/DocumentInformation';
import { DocumentOutline } from '@/components/article/DocumentOutline';
import { DocumentTemplatePicker } from '@/components/article/DocumentTemplatePicker';
import { type DocumentFont, documentFontClasses } from '@/components/article/documentFont';
import type { HeaderLayout } from '@/components/article/useArticleLayout';
import type { OutlineHeading } from '@/components/editor/document-outline';
import { AssignedTags } from '@/components/tags/TagSelector';
import ArticleIcon from '@/components/tree/ArticleIcon';
import { FieldLabel } from '@/components/ui/field';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Switch } from '@/components/ui/switch';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { show as showArticleIcon } from '@/routes/articles/icon';
import { ArticleReminder } from './ArticleReminder';

export function DocumentInspector({
    article,
    workspace,
    canEditDocument,
    canEditCoverImage,
    fullWidth,
    headerLayout,
    fontFamily,
    savingLayout,
    layoutError,
    changeFullWidth,
    changeHeaderLayout,
    changeFontFamily,
    headings,
    onNavigateHeading,
    statistics,
    updatedAt,
    onApplyTemplate,
    getTemplateSnapshot,
    reminderRequest,
    focusReminder,
}: {
    article: {
        id: number;
        title: string;
        summary?: string | null;
        icon?: string | null;
        icon_type?: string | null;
        is_template?: boolean;
        collection_id?: number | null;
        created_at?: string | null;
        cover_image_path?: string | null;
        cover_media_id?: number | null;
        cover_focus_x?: number | null;
        cover_focus_y?: number | null;
        updated_at?: string | null;
    };
    workspace: WorkspaceSummary;
    canEditDocument: boolean;
    canEditCoverImage: boolean;
    fullWidth: boolean;
    headerLayout: HeaderLayout;
    fontFamily: DocumentFont;
    savingLayout: boolean;
    layoutError: string;
    changeFullWidth: (value: boolean) => Promise<void>;
    changeHeaderLayout: (value: HeaderLayout) => Promise<void>;
    changeFontFamily: (value: DocumentFont) => Promise<void>;
    headings: OutlineHeading[];
    onNavigateHeading: (heading: OutlineHeading) => void;
    statistics: { wordCount: number; readingMinutes: number };
    updatedAt?: string | null;
    onApplyTemplate: (value: Value, signal?: AbortSignal, snapshot?: string) => Promise<void>;
    getTemplateSnapshot: () => string;
    reminderRequest?: number;
    focusReminder?: (input: HTMLButtonElement) => void;
}) {
    const { t: tEditor } = useTranslation('editor');

    const fullWidthId = useId();
    return (
        <>
            <div className="mt-2 flex items-center gap-2 px-1">
                <ArticleIcon
                    article={article}
                    className="size-4 shrink-0 object-contain text-base"
                    uploadUrl={showArticleIcon.url({ workspace, article })}
                />
                <p className="min-w-0 wrap-anywhere font-semibold">{article.title || tEditor('unnamed')}</p>
            </div>
            <div className="my-3 px-1">
                <AssignedTags articleId={article.id} showEmptyLabel />
            </div>
            <div className="grid min-w-0 gap-3">
                <DocumentOutline headings={headings} onNavigate={onNavigateHeading} />
                <InspectorSection defaultOpen={false} title={tEditor('summary')} icon={<FileText />}>
                    <ArticleSummaryEditor
                        key={article.id}
                        article={article}
                        workspace={workspace}
                        canEdit={canEditDocument}
                    />
                </InspectorSection>
                {!article.is_template && article.collection_id == null && (
                    <ArticleReminder
                        key={reminderRequest}
                        focusReminder={focusReminder}
                        workspace={workspace.slug}
                        article={article.id}
                    />
                )}
                <DocumentInformation createdAt={article.created_at} updatedAt={updatedAt} {...statistics}>
                    {canEditDocument && !article.is_template && (
                        <DocumentTemplatePicker
                            article={article}
                            workspace={workspace}
                            onApply={onApplyTemplate}
                            getSnapshot={getTemplateSnapshot}
                        />
                    )}
                </DocumentInformation>
                <InspectorSection defaultOpen={false} title={tEditor('featuredImage')} icon={<Image />}>
                    <ArticleCoverInspector
                        key={article.id}
                        article={article}
                        workspace={workspace}
                        canEdit={canEditCoverImage}
                    />
                </InspectorSection>
                <InspectorSection defaultOpen={false} title={tEditor('layout')} icon={<Settings2 />}>
                    <fieldset disabled={!canEditDocument || savingLayout}>
                        <legend className="text-sm font-medium">{tEditor('headerLayout')}</legend>
                        <div className="mt-2 grid grid-cols-2 gap-2">
                            {(
                                [
                                    ['standard', tEditor('default')],
                                    ['cover', tEditor('coverImage')],
                                ] as const
                            ).map(([value, label]) => (
                                <button
                                    key={value}
                                    type="button"
                                    aria-pressed={headerLayout === value}
                                    onClick={() => void changeHeaderLayout(value)}
                                    className={`grid gap-2 rounded-lg border p-2 text-left text-xs transition-colors disabled:opacity-50 ${headerLayout === value ? 'border-primary bg-accent ring-1 ring-primary' : 'border-border hover:bg-accent'}`}
                                >
                                    <span
                                        aria-hidden="true"
                                        className="overflow-hidden rounded border bg-background p-1.5"
                                    >
                                        <span
                                            className={
                                                value === 'cover'
                                                    ? 'flex h-12 items-end rounded-sm bg-muted-foreground/30 p-1'
                                                    : 'flex h-12 flex-col gap-1'
                                            }
                                        >
                                            {value === 'standard' && (
                                                <span className="h-5 rounded-sm bg-muted-foreground/30" />
                                            )}
                                            <span
                                                className={
                                                    value === 'cover'
                                                        ? 'h-1.5 w-2/3 rounded bg-foreground/70'
                                                        : 'h-1.5 w-2/3 rounded bg-foreground/50'
                                                }
                                            />
                                        </span>
                                        <span className="mt-1 block h-1 w-full rounded bg-muted-foreground/25" />
                                        <span className="mt-1 block h-1 w-4/5 rounded bg-muted-foreground/25" />
                                    </span>
                                    <span>{label}</span>
                                </button>
                            ))}
                        </div>
                    </fieldset>
                    <fieldset className="mt-5" disabled={!canEditDocument || savingLayout}>
                        <legend className="text-sm font-medium">{tEditor('font')}</legend>
                        <div className="mt-2 grid grid-cols-3 gap-2">
                            {(
                                [
                                    ['normal', tEditor('normal')],
                                    ['serif', tEditor('serif')],
                                    ['mono', tEditor('mono')],
                                ] as const
                            ).map(([value, label]) => (
                                <button
                                    key={value}
                                    type="button"
                                    aria-pressed={fontFamily === value}
                                    onClick={() => void changeFontFamily(value)}
                                    className={`grid gap-1 rounded-lg border px-2 py-2 text-center text-xs transition-colors disabled:opacity-50 ${fontFamily === value ? 'border-primary bg-accent ring-1 ring-primary' : 'border-border hover:bg-accent'}`}
                                >
                                    <span aria-hidden="true" className={`text-2xl ${documentFontClasses[value]}`}>
                                        Aa
                                    </span>
                                    <span>{label}</span>
                                </button>
                            ))}
                        </div>
                    </fieldset>
                    <div className="mt-5 flex items-center justify-between gap-3">
                        <FieldLabel htmlFor={fullWidthId}>{tEditor('fullWidth')}</FieldLabel>
                        <Switch
                            id={fullWidthId}
                            checked={fullWidth}
                            disabled={!canEditDocument || savingLayout}
                            onCheckedChange={(checked) => void changeFullWidth(checked)}
                        />
                    </div>
                    {layoutError && (
                        <p role="alert" className="mt-2 text-sm text-destructive">
                            {layoutError}
                        </p>
                    )}
                </InspectorSection>
            </div>
        </>
    );
}
