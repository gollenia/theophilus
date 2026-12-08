import { CalendarPlus, Database, FilePlus2, Plus } from 'lucide-react';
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
    const { openCreate } = useGoogleCalendar();
    return (
        <DropdownMenu>
            <DropdownMenuTrigger
                render={
                    <Button aria-label="Neu erstellen" size="icon-sm" title="Neu erstellen" variant="ghost">
                        <Plus aria-hidden="true" />
                    </Button>
                }
            />
            <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuItem onClick={() => window.setTimeout(() => openCreate(), 0)}>
                    <CalendarPlus /> Neuer Termin
                </DropdownMenuItem>
                <DropdownMenuItem onClick={onCreateWorkspace}>
                    <Plus />
                    Neuer Workspace
                </DropdownMenuItem>
                <DropdownMenuItem disabled={!hasWorkspace} onClick={onCreateArticle}>
                    <FilePlus2 />
                    Neue Seite
                </DropdownMenuItem>
                <DropdownMenuItem disabled={!hasWorkspace} onClick={onCreateCollection}>
                    <Database />
                    Neue Collection
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
