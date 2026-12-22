import { Head, usePage } from '@inertiajs/react';
import { ExternalLink } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { SettingsPageLayout } from '@/components/workspace/SettingsPageLayout';
import type { WorkspaceSummary } from '@/components/workspace/types';

type AboutProps = { appVersion: string | null; workspaces: WorkspaceSummary[] };

export default function About({ appVersion, workspaces }: AboutProps) {
    const { t } = useTranslation('settings');
    const { auth } = usePage<{ auth: { user: { is_admin: boolean } } }>().props;
    return (
        <>
            <Head title={t('about.page')} />
            <SettingsPageLayout workspaces={workspaces} current="about" isAdmin={auth.user.is_admin}>
                <section className="mx-auto flex max-w-2xl flex-col gap-6 px-8 py-12">
                    <h1 className="text-2xl font-semibold">{t('about.title')}</h1>
                    <div className="flex items-center gap-4">
                        <img src="/favicon.svg" alt="" className="size-12" />
                        <div>
                            <h2 className="text-lg font-semibold">Theophilus</h2>
                            <p className="text-sm text-muted-foreground">
                                {t('about.version', { version: appVersion || t('about.development') })}
                            </p>
                        </div>
                    </div>
                    <p className="text-sm text-muted-foreground">{t('about.hint')}</p>
                    <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3 text-sm">
                        <dt className="text-muted-foreground">{t('about.license')}</dt>
                        <dd>MIT</dd>
                        <dt className="text-muted-foreground">{t('about.project')}</dt>
                        <dd>
                            <a
                                className="inline-flex items-center gap-1 underline underline-offset-4"
                                href="https://github.com/gollenia/theophilus"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                {t('about.source')} <ExternalLink aria-hidden="true" className="size-3" />
                            </a>
                        </dd>
                        <dt className="text-muted-foreground">{t('about.changes')}</dt>
                        <dd>
                            <a
                                className="inline-flex items-center gap-1 underline underline-offset-4"
                                href="https://github.com/gollenia/theophilus/releases"
                                target="_blank"
                                rel="noopener noreferrer"
                            >
                                {t('about.releases')} <ExternalLink aria-hidden="true" className="size-3" />
                            </a>
                        </dd>
                    </dl>
                </section>
            </SettingsPageLayout>
        </>
    );
}
