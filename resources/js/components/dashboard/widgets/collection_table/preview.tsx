import type { TFunction } from 'i18next';
import { Table2 } from 'lucide-react';

export function collectionTablePreview(t: TFunction<'collections'>) {
    return {
        label: t('tableWidget'),
        icon: Table2,
        description: t('tablePreview'),
        preview: (
            <div className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-2">
                <strong>{t('book')}</strong>
                <strong>{t('status')}</strong>
                {['Genesis', 'Exodus', t('leviticus')].map((title, i) => (
                    <div className="contents" key={title}>
                        <span>{title}</span>
                        <span className={i === 0 ? 'rounded bg-emerald-500/15 px-2' : 'rounded bg-sky-500/15 px-2'}>
                            {i === 0 ? t('read') : t('openStatus')}
                        </span>
                    </div>
                ))}
            </div>
        ),
    };
}
