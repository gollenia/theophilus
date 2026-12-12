import { createSlatePlugin } from 'platejs';
import { BlockMarkerIcon, readBlockMarker } from '@/components/editor/block-marker';

export const BaseBlockMarker = createSlatePlugin({
    key: 'block_marker',
    render: {
        aboveNodes: ({ element }) => {
            const marker = readBlockMarker(element);
            if (!marker) return;
            return ({ children }) => (
                <div className="relative flow-root pr-8">
                    <div className="absolute top-0 right-0">
                        <BlockMarkerIcon marker={marker} />
                    </div>
                    {children}
                </div>
            );
        },
    },
});
