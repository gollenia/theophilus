import { showCaption } from '@platejs/caption/react';
import i18n from 'i18next';
import { AlignCenter, AlignLeft, AlignRight, Image as SectionIcon } from 'lucide-react';
import type { TElement } from 'platejs';
import type { PlateEditor } from 'platejs/react';
import { useId, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CalloutInspector } from '@/components/editor/callout-inspector';
import { ChartBlockInspector } from '@/components/editor/chart-block-inspector';
import { ColumnInspector } from '@/components/editor/column-inspector';
import { EquationInspector } from '@/components/editor/equation-inspector';
import { imageLinkUrl } from '@/components/editor/image-link';
import { MermaidInspector } from '@/components/editor/mermaid-inspector';
import { PropertyBlockInspector } from '@/components/editor/property-block-inspector';
import { type SelectedTable, TableInspector } from '@/components/editor/table-inspector';
import { MediaPicker } from '@/components/media/MediaPicker';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { InspectorSection } from '@/components/ui/inspector-section';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { show as showMedia, store as storeMedia } from '@/routes/articles/media';

export type SelectedBlock = { type: string; path: number[]; editor: PlateEditor; element: TElement };
type SelectedImage = { editor: PlateEditor; element: TElement };

type Props = {
    block: SelectedBlock | null;
    image: SelectedImage | null;
    table: SelectedTable | null;
    columns: SelectedTable | null;
    callout: SelectedTable | null;
    equation: SelectedTable | null;
    mermaid: SelectedTable | null;
    chart: SelectedTable | null;
    propertyBlock: SelectedTable | null;
    workspace: { slug: string };
    article: { id: number };
    canEdit: boolean;
    onImageChange: (image: SelectedImage | null) => void;
    onTableChange: (table: SelectedTable | null) => void;
    onColumnsChange: (columns: SelectedTable | null) => void;
    onCalloutChange: (callout: SelectedTable | null) => void;
    onEquationChange: (equation: SelectedTable | null) => void;
    onMermaidChange: (mermaid: SelectedTable | null) => void;
    onChartChange: (chart: SelectedTable | null) => void;
    onPropertyBlockChange: (block: SelectedTable | null) => void;
};

export function BlockInspector({
    block,
    image,
    table,
    columns,
    callout,
    equation,
    mermaid,
    chart,
    propertyBlock,
    workspace,
    article,
    canEdit,
    onImageChange,
    onTableChange,
    onColumnsChange,
    onCalloutChange,
    onEquationChange,
    onMermaidChange,
    onChartChange,
    onPropertyBlockChange,
}: Props) {
    const { t: tEditor } = useTranslation('editor');

    const altId = useId();
    const borderId = useId();
    const radiusId = useId();
    const linkId = useId();
    const linkErrorId = useId();
    const input = useRef<HTMLInputElement>(null);
    const currentImage = useRef(image);
    currentImage.current = image;
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState('');
    const [mediaOpen, setMediaOpen] = useState(false);

    if (propertyBlock)
        return <PropertyBlockInspector block={propertyBlock} canEdit={canEdit} onChange={onPropertyBlockChange} />;
    if (chart)
        return <ChartBlockInspector chart={chart} workspace={workspace} canEdit={canEdit} onChange={onChartChange} />;
    if (mermaid) return <MermaidInspector mermaid={mermaid} canEdit={canEdit} onChange={onMermaidChange} />;
    if (equation) return <EquationInspector equation={equation} canEdit={canEdit} onChange={onEquationChange} />;
    if (table) return <TableInspector table={table} canEdit={canEdit} onChange={onTableChange} />;
    if (!image && callout) return <CalloutInspector callout={callout} canEdit={canEdit} onChange={onCalloutChange} />;
    if (!image && columns) return <ColumnInspector columns={columns} canEdit={canEdit} onChange={onColumnsChange} />;
    if (!image) {
        if (block) return null;
        return <p className="text-sm text-muted-foreground">{tEditor('selectABlock')}</p>;
    }

    const { editor, element } = image;
    const assetId = Number(element.asset_id);
    const align = element.align === 'center' || element.align === 'right' ? element.align : 'left';
    const radius =
        typeof element.borderRadius === 'number' && Number.isFinite(element.borderRadius)
            ? Math.min(100, Math.max(0, element.borderRadius))
            : 4;
    const link = typeof element.linkUrl === 'string' ? element.linkUrl : '';
    const invalidLink = link.trim() !== '' && !imageLinkUrl(link);
    function currentImageEntry() {
        const path = editor.api.findPath(element);
        const entry = path
            ? editor.api.node<TElement>(path)
            : typeof element.id === 'string'
              ? editor.api.node<TElement>({ at: [], match: { id: element.id } })
              : undefined;
        return entry?.[0].type === 'img' ? entry : undefined;
    }
    function updateImage(properties: {
        align?: 'left' | 'center' | 'right';
        borderWidth?: number;
        borderRadius?: number;
        linkUrl?: string;
        alt?: string;
        asset_id?: number;
        url?: string;
    }) {
        const entry = currentImageEntry();
        if (!entry) return;
        editor.tf.setNodes(properties, { at: entry[1] });
        const updated = editor.api.node<TElement>(entry[1]);
        if (updated) onImageChange({ editor, element: updated[0] });
    }
    function updateAlt(alt: string) {
        updateImage({ alt });
    }
    function removeImage() {
        const entry = currentImageEntry();
        if (!entry) return;
        editor.tf.removeNodes({ at: entry[1] });
        onImageChange(null);
        editor.tf.focus();
    }
    async function replaceImage(file: File) {
        setUploading(true);
        setError('');
        const data = new FormData();
        data.append('image', file);
        try {
            const response = await fetch(storeMedia.url({ workspace, article }), {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'X-CSRF-TOKEN': document.querySelector<HTMLMetaElement>('meta[name="csrf-token"]')?.content ?? '',
                },
                body: data,
            });
            if (!response.ok) throw new Error();
            const asset: { id: number } = await response.json();
            if (currentImage.current?.element !== element) return;
            const path = currentImageEntry()?.[1];
            if (!path) throw new Error();
            editor.tf.setNodes({ asset_id: asset.id, url: '' }, { at: path });
            const updated = editor.api.node<TElement>(path);
            if (updated) onImageChange({ editor, element: updated[0] });
        } catch {
            setError(i18n.t('editor:replaceImageFailed'));
        } finally {
            setUploading(false);
        }
    }
    return (
        <InspectorSection title={tEditor('image')} icon={<SectionIcon />}>
            <div className="grid min-w-0 gap-3">
                {Number.isInteger(assetId) && assetId > 0 && (
                    <img
                        src={showMedia.url({ workspace, article, mediaAsset: assetId }, { query: { size: 'thumb' } })}
                        alt={String(element.alt ?? '')}
                        className="max-h-48 w-full rounded-md bg-muted object-contain"
                    />
                )}
                {canEdit && (
                    <div className="flex flex-wrap gap-2">
                        <Button type="button" variant="outline" disabled={uploading} onClick={() => setMediaOpen(true)}>
                            {uploading ? tEditor('uploading') : tEditor('replaceImage')}
                        </Button>
                        <Button type="button" variant="destructive" disabled={uploading} onClick={removeImage}>
                            {tEditor('removeImage')}
                        </Button>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={uploading}
                            onClick={() => {
                                const entry = currentImageEntry();
                                if (entry) showCaption(editor, entry[0]);
                            }}
                        >
                            {tEditor('editCaption')}
                        </Button>
                        <input
                            ref={input}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            className="sr-only"
                            aria-label={tEditor('chooseReplacementImage')}
                            onChange={(event) => {
                                const file = event.target.files?.[0];
                                event.target.value = '';
                                if (file) void replaceImage(file);
                            }}
                        />
                        <MediaPicker
                            workspace={workspace}
                            open={mediaOpen}
                            onOpenChange={setMediaOpen}
                            onUpload={() => {
                                setMediaOpen(false);
                                input.current?.click();
                            }}
                            onSelect={(asset) => {
                                setMediaOpen(false);
                                updateImage({ asset_id: asset.id, url: '' });
                            }}
                        />
                    </div>
                )}
                {error && (
                    <p role="alert" className="text-sm text-destructive">
                        {error}
                    </p>
                )}
                <FieldSet className="gap-2">
                    <FieldLegend variant="label" className="mb-0">
                        {tEditor('alignment')}
                    </FieldLegend>
                    <div className="inline-flex w-fit gap-1 rounded-md border p-1">
                        {(
                            [
                                { value: 'left', label: tEditor('alignLeft'), Icon: AlignLeft },
                                { value: 'center', label: tEditor('center'), Icon: AlignCenter },
                                { value: 'right', label: tEditor('alignRight'), Icon: AlignRight },
                            ] as const
                        ).map(({ value, label, Icon }) => (
                            <Button
                                key={value}
                                type="button"
                                size="icon-sm"
                                variant={align === value ? 'secondary' : 'ghost'}
                                aria-label={label}
                                aria-pressed={align === value}
                                disabled={!canEdit || uploading}
                                onClick={() => updateImage({ align: value })}
                            >
                                <Icon />
                            </Button>
                        ))}
                    </div>
                </FieldSet>
                <Field className="gap-2">
                    <FieldLabel htmlFor={borderId}>{tEditor('border')}</FieldLabel>
                    <Select
                        items={{
                            '0': tEditor('none'),
                            '1': tEditor('thin'),
                            '2': tEditor('medium'),
                            '4': tEditor('thick'),
                        }}
                        value={String(
                            [0, 1, 2, 4].includes(Number(element.borderWidth)) ? Number(element.borderWidth) : 0,
                        )}
                        disabled={!canEdit || uploading}
                        onValueChange={(value) => {
                            if (value !== null) updateImage({ borderWidth: Number(value) });
                        }}
                    >
                        <SelectTrigger id={borderId} className="w-full">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="0">{tEditor('none')}</SelectItem>
                            <SelectItem value="1">{tEditor('thin')}</SelectItem>
                            <SelectItem value="2">{tEditor('medium')}</SelectItem>
                            <SelectItem value="4">{tEditor('thick')}</SelectItem>
                        </SelectContent>
                    </Select>
                </Field>
                <Field className="gap-2">
                    <FieldLabel htmlFor={radiusId}>{tEditor('cornerRadius')}</FieldLabel>
                    <Slider
                        id={radiusId}
                        min={0}
                        max={100}
                        step={1}
                        value={radius}
                        disabled={!canEdit || uploading}
                        aria-valuetext={radius === 100 ? tEditor('fullyRounded') : `${radius} Pixel`}
                        onValueChange={(value) =>
                            updateImage({ borderRadius: Array.isArray(value) ? value[0] : value })
                        }
                    />
                    <p className="text-xs text-muted-foreground">
                        {radius === 100 ? tEditor('fullyRounded') : `${radius} px`}
                    </p>
                </Field>
                <Field className="gap-2">
                    <FieldLabel htmlFor={altId}>{tEditor('alternativeText')}</FieldLabel>
                    <Input
                        id={altId}
                        value={String(element.alt ?? '')}
                        disabled={!canEdit || uploading}
                        onChange={(event) => updateAlt(event.target.value)}
                    />
                </Field>
                <Field className="gap-2">
                    <FieldLabel htmlFor={linkId}>{tEditor('linkTarget')}</FieldLabel>
                    <Input
                        id={linkId}
                        type="text"
                        inputMode="url"
                        placeholder="https://…"
                        value={link}
                        disabled={!canEdit || uploading}
                        aria-invalid={invalidLink}
                        aria-describedby={invalidLink ? linkErrorId : undefined}
                        onChange={(event) => updateImage({ linkUrl: event.target.value })}
                    />
                    {invalidLink && (
                        <p id={linkErrorId} className="text-xs text-destructive">
                            {tEditor('enterAValidHttpOrHttps')}
                        </p>
                    )}
                </Field>
            </div>
        </InspectorSection>
    );
}
