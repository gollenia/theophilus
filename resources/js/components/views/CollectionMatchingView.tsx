import { Settings2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Catalogs } from '@/components/catalogs/catalog';
import { Button } from '@/components/ui/button';
import { show } from '@/routes/collections/matching';
import { MatchingInspector } from './MatchingInspector';
import { MatchingResults } from './MatchingResults';
import { catalogFields, type MatchingView, samePath } from './matching';
import type { CollectionEntry, CollectionProperty } from './table/types';
import { ViewToolbarSlot } from './ViewToolbarSlot';

type Props = {
    data: MatchingView;
    properties: CollectionProperty[];
    entries: CollectionEntry[];
    workspace: { slug: string };
    collection: { id: number };
    inspector: HTMLElement | null;
    toolbar: HTMLElement | null;
    openInspector: () => void;
    editable: boolean;
    catalogs: Catalogs;
};
export function CollectionMatchingView({
    data,
    properties,
    entries,
    workspace,
    collection,
    inspector,
    toolbar,
    openInspector,
    editable,
    catalogs,
}: Props) {
    const { t } = useTranslation('collections');
    const config = data.view.settings?.matching;
    const url = show.url({ workspace, collection });
    const fields = catalogFields(properties);
    const valid = config?.fields.every((p) => fields.some((f) => f.catalog === config.catalog && samePath(f.path, p)));
    const catalog = config && catalogs[config.catalog];
    const configure = (
        <Button size="sm" variant="outline" onClick={openInspector}>
            <Settings2 />
            {t('matchConfigure')}
        </Button>
    );
    return (
        <>
            {editable && (
                <>
                    <ViewToolbarSlot target={inspector}>
                        <MatchingInspector key={JSON.stringify(config)} url={url} data={data} properties={properties} />
                    </ViewToolbarSlot>
                    <ViewToolbarSlot target={toolbar}>{configure}</ViewToolbarSlot>
                </>
            )}
            {config && valid && catalog ? (
                <MatchingResults
                    key={JSON.stringify(config)}
                    url={url}
                    catalog={catalog}
                    config={config}
                    workspace={workspace}
                    entries={entries}
                    storageKey={JSON.stringify([
                        'matching',
                        data.user,
                        workspace.slug,
                        data.view.id,
                        config.catalog,
                        config.source,
                    ])}
                />
            ) : (
                <div className="space-y-3 py-10 text-center text-sm text-muted-foreground">
                    <p>{config ? t('matchError') : t('matchSetup')}</p>
                    {editable && configure}
                </div>
            )}
        </>
    );
}
