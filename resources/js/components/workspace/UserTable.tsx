import { type SortingState, useTable } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DataGrid, dataGridFeatures } from '@/components/reui/data-grid/data-grid';
import { DataGridTable } from '@/components/reui/data-grid/data-grid-table';
import { Button } from '@/components/ui/button';
import { UserActions } from '@/components/workspace/UserActions';
import { UserAvatar } from '@/components/workspace/UserAvatar';

export type ManagedUser = {
    id: number;
    name: string;
    email: string;
    is_admin: boolean;
    is_active: boolean;
    last_login_at: string | null;
    avatar_url: string | null;
};

function SortHeader({
    label,
    column,
}: {
    label: string;
    column: { getIsSorted: () => false | 'asc' | 'desc'; toggleSorting: (desc?: boolean) => void };
}) {
    const direction = column.getIsSorted();
    const Icon = direction === 'asc' ? ArrowUp : direction === 'desc' ? ArrowDown : ArrowUpDown;
    return (
        <Button
            type="button"
            variant="ghost"
            size="sm"
            className="-ml-2 h-8 gap-1"
            onClick={() => column.toggleSorting()}
        >
            {label}
            <Icon aria-hidden="true" className="size-3.5 text-muted-foreground" />
        </Button>
    );
}

export function UserTable({ users, currentUserId }: { users: ManagedUser[]; currentUserId: number }) {
    const [sorting, setSorting] = useState<SortingState>([{ id: 'name', desc: false }]);
    const columns = useMemo(
        () => [
            {
                id: 'name',
                accessorFn: (user: ManagedUser) => user.name,
                header: ({ column }: { column: Parameters<typeof SortHeader>[0]['column'] }) => (
                    <SortHeader label="Benutzer" column={column} />
                ),
                cell: ({ row }: { row: { original: ManagedUser } }) => {
                    const user = row.original;
                    return (
                        <div className="flex min-w-0 items-center gap-2">
                            <UserAvatar user={user} avatarUrl={user.avatar_url} size="sm" />
                            <span className="min-w-0 truncate font-medium">
                                {user.name}
                                {user.id === currentUserId ? ' (Du)' : ''}
                                {!user.is_active && (
                                    <span className="ml-2 text-xs font-normal text-muted-foreground">Inaktiv</span>
                                )}
                            </span>
                        </div>
                    );
                },
            },
            {
                id: 'email',
                accessorFn: (user: ManagedUser) => user.email,
                header: ({ column }: { column: Parameters<typeof SortHeader>[0]['column'] }) => (
                    <SortHeader label="E-Mail-Adresse" column={column} />
                ),
                cell: ({ row }: { row: { original: ManagedUser } }) => (
                    <span className="text-muted-foreground">{row.original.email}</span>
                ),
            },
            {
                id: 'last_login_at',
                accessorFn: (user: ManagedUser) => user.last_login_at ?? '',
                header: ({ column }: { column: Parameters<typeof SortHeader>[0]['column'] }) => (
                    <SortHeader label="Letzter Login" column={column} />
                ),
                cell: ({ row }: { row: { original: ManagedUser } }) => (
                    <span className="whitespace-nowrap text-muted-foreground">
                        {row.original.last_login_at
                            ? new Date(row.original.last_login_at).toLocaleString('de-AT', {
                                  dateStyle: 'medium',
                                  timeStyle: 'short',
                              })
                            : '–'}
                    </span>
                ),
            },
            {
                id: 'role',
                accessorFn: (user: ManagedUser) => (user.is_admin ? 'Administrator' : 'Benutzer'),
                header: ({ column }: { column: Parameters<typeof SortHeader>[0]['column'] }) => (
                    <SortHeader label="Rolle" column={column} />
                ),
                cell: ({ getValue }: { getValue: () => unknown }) => <span>{String(getValue())}</span>,
            },
            {
                id: 'actions',
                header: () => <span className="sr-only">Aktionen</span>,
                enableSorting: false,
                cell: ({ row }: { row: { original: ManagedUser } }) => <UserActions user={row.original} />,
            },
        ],
        [currentUserId],
    );
    const table = useTable({
        features: dataGridFeatures,
        data: users,
        columns,
        getRowId: (user) => String(user.id),
        manualPagination: true,
        state: { sorting },
        onSortingChange: setSorting,
    });
    return (
        <DataGrid
            table={table}
            recordCount={users.length}
            tableClassNames={{
                headerRow: '[&>th]:border-neutral-300 dark:[&>th]:border-border',
                bodyRow: '[&>td]:border-neutral-300 dark:[&>td]:border-border',
            }}
        >
            <DataGridTable />
        </DataGrid>
    );
}
