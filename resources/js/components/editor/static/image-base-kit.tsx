import { BaseImagePlugin } from '@platejs/media';
import { NodeApi, type TElement } from 'platejs';
import { SlateElement, type SlateElementProps } from 'platejs/static';
import { createContext, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { imageLinkUrl } from '@/components/editor/image-link';
import type { WorkspaceSummary } from '@/components/workspace/types';
import { show } from '@/routes/articles/media';
import { image as sharedImage } from '@/routes/shared-pages';

export const StaticImageContext = createContext<{
    workspace: Pick<WorkspaceSummary, 'slug'>;
    article: { id: number };
    original?: boolean;
    publicToken?: string;
} | null>(null);

function ImageElementStatic(props: SlateElementProps) {
    const { t: tEditor } = useTranslation('editor');

    const context = useContext(StaticImageContext);
    const element = props.element;
    const assetId = Number(element.asset_id);
    const align = element.align === 'center' || element.align === 'right' ? element.align : 'left';
    const width = typeof element.width === 'number' || typeof element.width === 'string' ? element.width : undefined;
    const borderWidth = [0, 1, 2, 4].includes(Number(element.borderWidth)) ? Number(element.borderWidth) : 0;
    const radius =
        typeof element.borderRadius === 'number' && Number.isFinite(element.borderRadius)
            ? Math.min(100, Math.max(0, element.borderRadius))
            : 4;
    const link = imageLinkUrl(element.linkUrl);
    const caption = Array.isArray(element.caption) ? NodeApi.string({ children: element.caption } as TElement) : '';
    const image = context && Number.isInteger(assetId) && assetId > 0 && (
        <img
            loading={context.original ? 'eager' : 'lazy'}
            decoding={context.original ? 'auto' : 'async'}
            className="block w-full max-w-full"
            src={
                context.publicToken
                    ? sharedImage.url({ token: context.publicToken, mediaAsset: assetId })
                    : show.url(
                          { workspace: context.workspace, article: context.article, mediaAsset: assetId },
                          context.original ? undefined : { query: { size: 'content' } },
                      )
            }
            alt={String(element.alt ?? '')}
            style={{
                borderWidth,
                borderStyle: 'solid',
                borderColor: 'var(--border)',
                borderRadius: radius === 100 ? '50%' : radius,
            }}
        />
    );
    return (
        <SlateElement {...props}>
            <figure
                className={`my-3 max-w-full ${align === 'center' ? 'mx-auto' : align === 'right' ? 'ml-auto' : ''}`}
                style={{ width }}
            >
                {image &&
                    (link ? (
                        <a href={link} aria-label={String(element.alt || tEditor('openImageLink'))}>
                            {image}
                        </a>
                    ) : (
                        image
                    ))}
                {image && caption && (
                    <figcaption className="mt-2 text-center text-sm text-muted-foreground">{caption}</figcaption>
                )}
            </figure>
            {props.children}
        </SlateElement>
    );
}

export const BaseImageKit = [BaseImagePlugin.withComponent(ImageElementStatic)];
