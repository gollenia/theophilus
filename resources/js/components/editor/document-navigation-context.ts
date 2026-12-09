import { createContext } from 'react';

export const DocumentNavigationContext = createContext<(() => Promise<boolean>) | null>(null);
