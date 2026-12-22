import type { ReactNode } from 'react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { show } from '@/routes/profile/avatar';

export type SidebarUser = {
    name: string;
    email: string;
    is_admin: boolean;
    avatar_path?: string | null;
    updated_at?: string | null;
};

export function UserAvatar({
    user,
    size = 'default',
    avatarUrl,
    className,
    fallback,
}: {
    user: SidebarUser;
    size?: 'default' | 'sm' | 'lg';
    className?: string;
    fallback?: ReactNode;
    avatarUrl?: string | null;
}) {
    const initials = user.name
        .trim()
        .split(/\s+/)
        .slice(0, 2)
        .map((part) => part[0])
        .join('')
        .toLocaleUpperCase();
    return (
        <Avatar size={size} className={className}>
            {(avatarUrl || user.avatar_path) && (
                <AvatarImage src={avatarUrl ?? show.url({ query: { v: user.avatar_path } })} alt="" />
            )}
            <AvatarFallback>{fallback ?? initials}</AvatarFallback>
        </Avatar>
    );
}
