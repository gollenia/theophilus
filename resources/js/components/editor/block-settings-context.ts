import type { TElement } from 'platejs';
import { createContext } from 'react';

export const BlockSettingsContext = createContext<(element: TElement) => void>(() => {});
