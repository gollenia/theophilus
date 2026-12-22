import { CalendarPlus, Database, FilePlus2, Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useGoogleCalendar } from '@/components/calendar/GoogleCalendarContext';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

interface WorkspaceCreateMenuProps {
    hasWorkspace: boolean;
    onCreateArticle: () => void;
    onCreateCollection: () => void;
    onCreateWorkspace: () => void;
}

export function WorkspaceCreateMenu({
    hasWorkspace,
    onCreateArticle,
    onCreateCollection,
    onCreateWorkspace,
}: WorkspaceCreateMenuProps) {
    const { t } = useTranslation('navigation');
    const { openCreate } = useGoogleCalendar();
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={
                    <Button aria-label={t('actions.create')} size="icon-sm" title={t('actions.create')} variant="ghost">
                        <Plus aria-hidden="true" />
                    </Button>
                }
            />
            <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem onClick={() => window.setTimeout(() => openCreate(), 0)}>
                    <CalendarPlus /> {t('actions.event')}
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onCreateWorkspace}>
                    <Plus />
                    {t('actions.workspace')}
                </DropdownMenuItem>
                <DropdownMenuItem disabled={!hasWorkspace} onClick={onCreateArticle}>
                    <FilePlus2 />
                    {t('actions.page')}
                </DropdownMenuItem>
                <DropdownMenuItem disabled={!hasWorkspace} onClick={onCreateCollection}>
                    <Database />
                    {t('actions.collection')}
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
