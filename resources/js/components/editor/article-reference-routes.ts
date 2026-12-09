import { print as printPublicArticle } from '@/routes/public-articles';
import { show as showPublicBlock } from '@/routes/public-articles/blocks';
import type { ArticleReference } from './block-link';

export function articleReferencePrintUrl(reference: ArticleReference): string {
    return printPublicArticle.url({ publicId: reference.publicId });
}

export function articleReferenceBlockUrl(reference: ArticleReference & { block: string }): string {
    return showPublicBlock.url({ publicId: reference.publicId, block: reference.block });
}
