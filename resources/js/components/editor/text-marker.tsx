import { createSlatePlugin } from 'platejs';
import { createPlatePlugin, PlateLeaf, type PlateLeafProps } from 'platejs/react';
import { SlateLeaf, type SlateLeafProps } from 'platejs/static';
import type { CSSProperties } from 'react';

function markerStyle(value: unknown): CSSProperties {
    const color = typeof value === 'string' && /^[a-z]+$/.test(value) ? `var(--editor-marker-${value})` : 'transparent';
    return {
        backgroundImage: `linear-gradient(178deg, transparent 7%, ${color} 12%, ${color} 88%, transparent 93%)`,
        boxDecorationBreak: 'clone',
        WebkitBoxDecorationBreak: 'clone',
        printColorAdjust: 'exact',
    };
}

function MarkerLeaf(props: PlateLeafProps) {
    return (
        <PlateLeaf {...props} style={markerStyle(props.leaf.markerColor)}>
            {props.children}
        </PlateLeaf>
    );
}

function MarkerLeafStatic(props: SlateLeafProps) {
    return (
        <SlateLeaf {...props} style={markerStyle(props.leaf.markerColor)}>
            {props.children}
        </SlateLeaf>
    );
}

export const TextMarkerPlugin = createPlatePlugin({ key: 'markerColor', node: { isLeaf: true } }).withComponent(
    MarkerLeaf,
);
export const BaseTextMarkerPlugin = createSlatePlugin({ key: 'markerColor', node: { isLeaf: true } }).withComponent(
    MarkerLeafStatic,
);
