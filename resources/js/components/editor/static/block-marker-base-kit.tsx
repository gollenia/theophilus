import { createSlatePlugin } from 'platejs';
import { BlockMarkerIcon, readBlockMarker } from '@/components/editor/block-marker';

export const BaseBlockMarker = createSlatePlugin({
    key: 'block_marker',
    render: {
        aboveNodes: ({ element, path }) => {
            if (path?.length === 1) return;
            const marker = readBlockMarker(element);
            if (!marker) return;
            return ({ children }) => (
                <div className="relative flow-root">
                    <div className="absolute top-0 left-full ml-1">
                        <BlockMarkerIcon marker={marker} />
                    </div>
                    {children}
                </div>
            );
        },
    },
});
