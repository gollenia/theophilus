export type { CurveFactory } from 'd3-shape';
// Curves for the `curve` prop of Line, Area, PatternArea and ProfitLossLine (d3-shape's factories), so a chart needs no d3 import.
export {
    curveBasis,
    curveBumpX,
    curveCardinal,
    curveCatmullRom,
    curveLinear,
    curveMonotoneX,
    curveNatural,
    curveStep,
    curveStepAfter,
    curveStepBefore,
} from 'd3-shape';
export type { AreaChartProps } from './area-chart';
// Area
export { AreaChart } from './area-chart';
export { AreaChartLoading } from './area-chart-loading';
export type { BarDepthProviderProps } from './bar/carriers';
export { BarYAxis } from './bar/carriers';
export { useBarDepthEntries } from './bar/depth-entries';
export type { BarChartProps } from './bar-chart';
// Bar
export { BarChart } from './bar-chart';
export { BarChartLoading } from './bar-chart-loading';
export type { CandlestickChartProps } from './candlestick-chart';
// Candlestick
export { CandlestickChart } from './candlestick-chart';
export type {
    LineSeriesTerminalMarkerProps,
    MarkerGroupProps,
    ProfitLossLineProps,
    ProjectionLineEndMarkerProps,
    ProjectionLineProps,
    SeriesMarkersProps,
} from './children';
// Cartesian layers, composed as children of the cartesian charts above.
export {
    Area,
    Background,
    Bar,
    BarColumnTrack,
    BarDepthBack,
    BarDepthFront,
    BarDepthProvider,
    BarPulse,
    BarSquares,
    BarXAxis,
    Candlestick,
    ChartMarkers,
    ChartTooltip,
    Grid,
    Line,
    LineSeriesTerminalMarker,
    LiveLine,
    LiveXAxis,
    LiveYAxis,
    MarkerGroup,
    PatternArea,
    ProfitLossLine,
    ProjectionLine,
    ProjectionLineEndMarker,
    Scatter,
    SeriesBar,
    SeriesMarkers,
    XAxis,
    YAxis,
} from './children';
export type { ComposedChartProps } from './composed-chart';
// Composed
export { ComposedChart } from './composed-chart';
export type { BollingerBandsOptions } from './core/analytics/bollinger';
export { withBollingerBands } from './core/analytics/bollinger';
export type { LinearRegression, TrendPoint, TrendSegment } from './core/analytics/trend';
export { computeLinearRegression, computeTrendSegment, interpolateTrendSegment } from './core/analytics/trend';
export type { SquareColumnLayout } from './core/bar/geometry';
export { computeSquareColumn, topSquareCenterY } from './core/bar/geometry';
export type { UseAnimatedYDomainsOptions } from './core/cartesian/animated-y-domains';
export type { DateRange, DateRangeAlign, WeekdayIndex } from './core/cartesian/date-ranges';
export {
    computeWeekendIndexRuns,
    computeWeekendRanges,
    DEFAULT_WEEKEND_DAYS,
    isWeekendDate,
} from './core/cartesian/date-ranges';
export type { Momentum } from './core/live-line/momentum';
export { detectMomentum } from './core/live-line/momentum';
export type { ProfitLossSegment } from './core/profit-loss';
export type {
    BarAnimationType,
    BarChartLoadingProps,
    BarColumnTrackProps,
    BarDepthBackProps,
    BarDepthEntry,
    BarDepthFrontProps,
    BarDepthSegment,
    BarLineCap,
    BarOrientation,
    BarProps,
    BarPulseProps,
    BarSquaresProps,
    BarXAxisProps,
    BarYAxisProps,
} from './core/types/bar';
export type {
    ChartBrushLayoutState,
    ChartBrushPatternPreset,
    ChartBrushSelection,
    ChartBrushSelectionOverlayProps,
    ChartBrushSelectionPattern,
    ChartBrushTrackOverlayProps,
    ChartBrushTrackOverlayStyle,
} from './core/types/brush';
export type { CandlestickProps, OHLCDataPoint } from './core/types/candlestick';
// Selection and brush
export type {
    AreaChartLoadingProps,
    AreaConfig as AreaProps,
    BackgroundConfig as BackgroundProps,
    ChartSelection,
    GridProps,
    IndicatorFadeEdges,
    LineBackdropProps,
    LineBackdropStop,
    LineConfig as LineProps,
    LineGlow,
    LineHighlight,
    PatternAreaConfig as PatternAreaProps,
    ProjectionLineConfig,
    ProjectionPoint,
    ProjectionStrokeStyle,
    ScatterConfig as ScatterProps,
    ScatterInactiveMode,
    ScatterJitter,
    SegmentBackgroundProps,
    SegmentLineProps,
    SegmentLineVariant,
    SeriesPointMarkerProps,
    SeriesPointMarkerStyle,
    StrokeGradient,
    StrokeGradientStop,
    TrendLineProps,
    TrendLineStrokeStyle,
    XAxisConfig as XAxisProps,
    YAxisConfig as YAxisProps,
} from './core/types/cartesian';
export type { SeriesBarProps } from './core/types/composed';
export type { ReferenceAreaConfig } from './core/types/context';
export type { ProfitLossLegendProps } from './core/types/legend';
export type { ChartLinkProps, ChartWindow, ChartZoomProps } from './core/types/link';
export type {
    LiveLineConfig as LiveLineProps,
    LiveLinePoint,
    LiveXAxisConfig as LiveXAxisProps,
    LiveYAxisConfig as LiveYAxisProps,
    MomentumColors,
} from './core/types/live-line';
export type {
    BackgroundPatternLayerProps,
    BandConfig,
    BandFadeEdges,
    BandFillType,
    BandProps,
    BandStrokeProps,
    ChartCrosshairProps,
    DeadlineDate,
    DeadlineFillType,
    DeadlineProps,
    WeekendsFillType,
    WeekendsProps,
} from './core/types/range-overlays';
export type {
    ReferenceAreaIfOverflow,
    ReferenceAreaProps,
    ReferenceAreaRect,
    ReferenceAreaStrokeStyle,
} from './core/types/reference-area';
export type {
    ChartBrushLayoutProps,
    ChartBrushProps,
} from './kit/brush';
export {
    BrushLayout as ChartBrushLayout,
    ChartBrush,
    ChartBrushSelectionOverlay,
    ChartBrushTrackOverlay,
} from './kit/brush';
// Series styling and analytics: the line's backdrop, glow, colour ramp and highlight, trend lines and bands
export { LineBackdrop, TrendLine } from './kit/cartesian/series-layer-carriers';
export { useAnimatedYDomains } from './kit/cartesian/use-animated-y-domains';
export { ProfitLossLegendHoverProvider, useProfitLossLegendHover } from './kit/legend/legend';
export type { TooltipDetailProps } from './kit/link';
// Linked charts (syncId, syncY, activeIndex) and zoom
export { ChartZoom, TooltipDetail } from './kit/link';
export { useActiveMarkers } from './kit/tooltip/use-active-markers';
export type {
    ChartMarker,
    ChartMarkersProps,
} from './kit/types';
export type { LineChartProps } from './line-chart';
export { LineChart } from './line-chart';
export type { LineChartLoadingProps } from './line-chart-loading';
export { LineChartLoading } from './line-chart-loading';
export type { LiveLineChartProps } from './live-line-chart';
// Live line
export { LiveLineChart } from './live-line-chart';
export type { TooltipHeaderProps } from './overlay-views';
export { BackgroundPatternLayer, TooltipHeader, useChartInteraction } from './overlay-views';
export { ProfitLossLegend } from './profit-loss-legend';
// Range overlays: Band, Deadline, Weekends and the finance-style ChartCrosshair, composed as children of the time-series charts above.
export {
    Band,
    CHART_CLIP_PASSTHROUGH,
    ChartCrosshair,
    Deadline,
    extractBandConfigs,
    extractProjectionLineConfigs,
    Weekends,
} from './range-overlays';
export { ReferenceArea } from './reference-area';
export type { ScatterChartProps } from './scatter-chart';
// Scatter
export { ScatterChart } from './scatter-chart';
export { SegmentBackground, SegmentLineFrom, SegmentLineTo } from './segment';
export { SeriesPointMarker } from './series-point-marker';

// ---------------------------------------------------------------------------
// Polar and other chart families
// ---------------------------------------------------------------------------

export type {
    ChoroplethChartProps,
    ChoroplethContextValue,
    ChoroplethFeature,
    ChoroplethFeatureProperties,
    ChoroplethFeatureProps,
    ChoroplethGraticuleProps,
    ChoroplethTooltipData,
    ChoroplethTooltipProps,
} from './choropleth-chart';
// Choropleth
export {
    ChoroplethBackground,
    ChoroplethChart,
    ChoroplethDotGrid,
    ChoroplethFeatureComponent,
    ChoroplethGraticule,
    ChoroplethMarker,
    ChoroplethProvider,
    ChoroplethTooltip,
    useChoropleth,
    useChoroplethCamera,
    useChoroplethZoom,
} from './choropleth-chart';
export { choroplethCssVars, defaultChoroplethColors, pieCssVars, ringCssVars, sankeyCssVars } from './core/css-vars';
export type { HeatmapWeekRange } from './core/heatmap/calendar';
export {
    getHeatmapCalendarRangeStart,
    getHeatmapWeekCount,
    getHeatmapWeekStartAlignedToRange,
    getHeatmapWeekStartSunday,
    getHeatmapYearStartMonth,
    HEATMAP_MONTHS_ONE_YEAR,
    HEATMAP_MONTHS_SIX,
    HEATMAP_WEEKS_ONE_YEAR,
    resolveHeatmapWeekRange,
} from './core/heatmap/calendar';
export {
    buildHeatmapColorScale,
    buildHeatmapColorScaleFromStyles,
    buildHeatmapFillScale,
    defaultHeatmapColorScale,
    defaultHeatmapFillScale,
    heatmapLevelPatternId,
    isHeatmapLevelPattern,
    levelStylesFromColors,
    resolveHeatmapLevelStyles,
} from './core/heatmap/colors';
export {
    filterHeatmapColumns,
    getHeatmapColumnMonthAnchor,
    getHeatmapTimeExtent,
    inferHeatmapCalendarRangeStart,
} from './core/heatmap/columns';
export { getHeatmapContributionLevel } from './core/heatmap/contribution-level';
export { heatmapCssVars, levelColorsFromStyles } from './core/heatmap/css-vars';
export { formatHeatmapYAxisLabel, getHeatmapDayLabels, shouldShowHeatmapYAxisTick } from './core/heatmap/day-labels';
export {
    formatHeatmapContributionLabel,
    formatHeatmapTooltipDate,
    formatHeatmapTooltipWeekday,
} from './core/heatmap/format';
export { buildHeatmapRowOpacity } from './core/heatmap/hover-style';
export { buildHeatmapLegendGradient } from './core/heatmap/legend-gradient';
export { getHeatmapSeparatorColumnIndices } from './core/heatmap/separators';
export type {
    ArcGeometry,
    SunburstEnterTiming,
    SunburstRevealSchedule,
    SunburstSegmentEnterDelays,
} from './core/helpers';
export {
    arcPath,
    buildRevealDelays,
    buildRevealSchedule,
    buildSunburstEnterTiming,
    centroidAngle,
    geomCentroidAngle,
    geomCentroidRadius,
    geometryFor,
    lerpGeometry,
    localProgress,
    segmentRevealFromRingSweep,
    transitionGeometry,
} from './core/helpers';
export type { SankeyLinkDatum, SankeyNodeDatum } from './core/sankey/types';
export type {
    ChoroplethBackgroundProps,
    ChoroplethCameraApi,
    ChoroplethDotGridProps,
    ChoroplethDotLattice,
    ChoroplethFocusView,
    ChoroplethMarkerProps,
    ChoroplethMarkerPulse,
    ChoroplethMarkerShape,
    ChoroplethMarkerTooltipData,
    ChoroplethOverviewView,
    ChoroplethPerspective,
    ChoroplethViewSide,
    ChoroplethZoomTransition,
    TransformMatrix,
} from './core/types/choropleth';
export type { FunnelGradientStop, FunnelStage } from './core/types/funnel';
export type { PieArcData, PieData, PieSliceProps } from './core/types/pie';
export type { RadarContextValue } from './core/types/radar';
export type { SankeyTooltipData } from './core/types/sankey';
export type { SunburstEnterTransition } from './core/types/sunburst';
export * from './diverging';
export type { FunnelChartProps } from './funnel-chart';
// Funnel
export { FunnelChart } from './funnel-chart';
export type {
    GaugeArcStyle,
    GaugeCenterDiscOptions,
    GaugeDotsOptions,
    GaugeGlowOptions,
    GaugeLabelAlign,
    GaugeLabelPlacement,
    GaugeNeedleOptions,
    GaugeNeedleVariant,
    GaugeOrientation,
    GaugeProgressRingOptions,
    GaugeProps,
    GaugeRulerLabelOptions,
    GaugeRulerOptions,
    GaugeRulerPosition,
    GaugeSectorOptions,
    GaugeZone,
    GaugeZoneDisplay,
} from './gauge';
// Gauge
export { Gauge } from './gauge';
export { HeatmapProvider } from './heatmap/context';
export type {
    HeatmapBin,
    HeatmapCellsProps,
    HeatmapChartLoadingProps,
    HeatmapChartProps,
    HeatmapColumn,
    HeatmapContextValue,
    HeatmapLayout,
    HeatmapLegendProps,
    HeatmapLegendVariant,
    HeatmapLevelColors,
    HeatmapLevelFillMode,
    HeatmapLevelStyle,
    HeatmapLevelStyles,
    HeatmapSeparatorProps,
    HeatmapTooltipProps,
    HeatmapWeekStartDay,
    HeatmapXAxisProps,
    HeatmapYAxisLabelFormat,
    HeatmapYAxisProps,
    HeatmapYAxisTickFilter,
} from './heatmap-chart';
// Heatmap
export {
    HEATMAP_DAY_LABELS,
    HEATMAP_DEFAULT_LEVEL_COLORS,
    HEATMAP_DEFAULT_LEVEL_STYLES,
    HEATMAP_LEGEND_LEVELS,
    HeatmapCells,
    HeatmapChart,
    HeatmapChartLoading,
    HeatmapInteractionBoundary,
    HeatmapInteractionProvider,
    HeatmapLegend,
    HeatmapSeparator,
    HeatmapTooltip,
    HeatmapXAxis,
    HeatmapYAxis,
    useHeatmap,
} from './heatmap-chart';
export * from './marimekko';
export * from './network';
export type { PieCenterProps, PieCenterShellProps } from './pie/center';
export { PieCenter, PieCenterShell } from './pie/center';
export type { PieContextValue } from './pie/model';
export { defaultPieColors, PieProvider, PieSlice, usePie, usePieHover, usePieStable } from './pie/model';
export type { PieChartProps, PieSliceHoverEffect } from './pie-chart';
// Pie
export { DEFAULT_HOVER_OFFSET, PieChart } from './pie-chart';
export { RadarProvider, radarCssVars, useRadar, useRadarHover, useRadarStable } from './radar/context';
export type {
    RadarAreaProps,
    RadarAxisProps,
    RadarChartProps,
    RadarData,
    RadarGridProps,
    RadarLabelsProps,
    RadarMetric,
} from './radar-chart';
// Radar
export {
    DEFAULT_RADAR_COLORS as defaultRadarColors,
    RadarArea,
    RadarAxis,
    RadarChart,
    RadarGrid,
    RadarLabels,
} from './radar-chart';
// Radial (24h clocks, categories and time series around a circle or a partial arc, angular ring bars): its barrel.
export * from './radial';
export type { RingCenterProps } from './ring/center';
export { RingCenter } from './ring/center';
export { defaultRingColors, RingProvider, useRing, useRingHover, useRingStable } from './ring/model';
export type {
    RingChartProps,
    RingContextValue,
    RingData,
    RingGridProps,
    RingLabelsProps,
    RingLineCap,
    RingProps,
} from './ring-chart';
// Ring
export { Ring, RingChart, RingGrid, RingLabels } from './ring-chart';
export type { SankeyContextValue } from './sankey/context';
export { SankeyProvider, useSankey } from './sankey/context';
export type {
    SankeyChartProps,
    SankeyData,
    SankeyLabelOrientation,
    SankeyLinkProps,
    SankeyNodeProps,
    SankeyTooltipProps,
} from './sankey-chart';
// Sankey
export { SankeyChart, SankeyLink, SankeyNode, SankeyTooltip } from './sankey-chart';
// Sparklines: tiny line, area and bar charts for tables and stat cards (no chart engine: core/sparkline/controller.ts)
export * from './sparkline';
export * from './stream';
export type {
    ArcDatum,
    Focus,
    SunburstBreadcrumbItem,
    SunburstBreadcrumbProps,
    SunburstCenterProps,
    SunburstChartProps,
    SunburstHintContext,
    SunburstHintProps,
    SunburstLabelsProps,
    SunburstNode,
    SunburstSegmentProps,
} from './sunburst-chart';
// Sunburst
export {
    buildArcs,
    clockwiseFraction,
    defaultSunburstColors,
    defaultSunburstGrowPadding,
    opacityForRelativeDepth,
    ringOptions,
    SunburstBreadcrumb,
    SunburstCenter,
    SunburstChart,
    SunburstHint,
    SunburstLabels,
    SunburstSegment,
    sumValues,
    sunburstCssVars,
    useSunburstBreadcrumbItems,
    useSunburstHover,
    useSunburstStable,
} from './sunburst-chart';
export * from './tree';
// TanStack Charts catalog families on the mark chart (core/mark-chart): treemap, waffle, marimekko, stream, diverging bars, tree, network
export * from './treemap';
export * from './waffle';

// ---------------------------------------------------------------------------
// Spatial charts (TanStack Charts' spatial and geo marks, on core/spatial/controller.ts): each family's barrel, its names listed
// ---------------------------------------------------------------------------

export type {
    BubbleMapBubblesProps,
    BubbleMapChartLoadingProps,
    BubbleMapChartProps,
    BubbleMapGraticuleProps,
    BubbleMapLandProps,
    BubbleMapLegendProps,
    BubbleMapTooltipArgs,
    BubbleMapTooltipProps,
    SpatialProjection,
} from './bubble-map';
export {
    BubbleMapBubbles,
    BubbleMapChart,
    BubbleMapChartLoading,
    BubbleMapGraticule,
    BubbleMapLand,
    BubbleMapLegend,
    BubbleMapTooltip,
} from './bubble-map';
export type {
    DensityAxisProps,
    DensityChartLoadingProps,
    DensityChartProps,
    DensityContoursProps,
    DensityGridProps,
    DensityLegendProps,
    DensityPointsProps,
    DensityTooltipArgs,
    DensityTooltipProps,
} from './density';
export {
    DensityChart,
    DensityChartLoading,
    DensityContours,
    DensityGrid,
    DensityLegend,
    DensityPoints,
    DensityTooltip,
    DensityXAxis,
    DensityYAxis,
} from './density';
export type {
    GlobeChartLoadingProps,
    GlobeChartProps,
    GlobeGraticuleProps,
    GlobeLandProps,
    GlobeMarkersProps,
    GlobeSphereProps,
    GlobeTooltipArgs,
    GlobeTooltipProps,
} from './globe';
export {
    GlobeChart,
    GlobeChartLoading,
    GlobeGraticule,
    GlobeLand,
    GlobeMarkers,
    GlobeSphere,
    GlobeTooltip,
} from './globe';
export type {
    HexbinAxisProps,
    HexbinBin,
    HexbinCellsProps,
    HexbinChartLoadingProps,
    HexbinChartProps,
    HexbinGridProps,
    HexbinLegendProps,
    HexbinReduce,
    HexbinTooltipArgs,
    HexbinTooltipProps,
} from './hexbin';
export {
    HexbinCells,
    HexbinChart,
    HexbinChartLoading,
    HexbinGrid,
    HexbinLegend,
    HexbinTooltip,
    HexbinXAxis,
    HexbinYAxis,
} from './hexbin';
export type {
    RouteMapChartLoadingProps,
    RouteMapChartProps,
    RouteMapData,
    RouteMapGraticuleProps,
    RouteMapLandProps,
    RouteMapLegendProps,
    RouteMapPlace,
    RouteMapPlacesProps,
    RouteMapRoute,
    RouteMapRoutesProps,
    RouteMapTooltipArgs,
    RouteMapTooltipProps,
} from './route-map';
export {
    RouteMapChart,
    RouteMapChartLoading,
    RouteMapGraticule,
    RouteMapLand,
    RouteMapLegend,
    RouteMapPlaces,
    RouteMapRoutes,
    RouteMapTooltip,
} from './route-map';
export type {
    VectorFieldArrowsProps,
    VectorFieldAxisProps,
    VectorFieldChartLoadingProps,
    VectorFieldChartProps,
    VectorFieldGridProps,
    VectorFieldLegendProps,
    VectorFieldTooltipArgs,
    VectorFieldTooltipProps,
    VectorFieldVector,
} from './vector-field';
export {
    VectorFieldArrows,
    VectorFieldChart,
    VectorFieldChartLoading,
    VectorFieldGrid,
    VectorFieldLegend,
    VectorFieldTooltip,
    VectorFieldXAxis,
    VectorFieldYAxis,
} from './vector-field';

// ---------------------------------------------------------------------------
// Shared primitives
// ---------------------------------------------------------------------------

export { ChartLoadingLabel } from './chart-loading-label';
export type { ChartRevealClipProps } from './chart-reveal-clip';
export { ChartRevealClip } from './chart-reveal-clip';
export type { ChartStatFlowProps } from './chart-stat-flow';
// Centre statistic
export {
    ChartStatFlow,
    chartCenterContainerClassName,
    chartCenterLabelClassName,
    chartCenterValueClassName,
    defaultChartStatFlowFormat,
} from './chart-stat-flow';
export type { ChartDataTableProps } from './core/a11y/data-table';
export type { ChartDescription, DescribedColumn, DescribedRow } from './core/a11y/describe';
// The dense marks' canvas renderer (`renderer={canvasRenderer}` on Line, Area, Scatter and HeatmapCells, core/canvas/): bundled only when imported
export { canvasRenderer } from './core/canvas/mark-renderer';
export type { ChartCanvasRenderer, ChartMarkRenderer } from './core/canvas/renderer';
export { DEFAULT_CHART_CONFIG } from './core/cartesian/chart-config';
export type { GenerateChartSkeletonDataOptions } from './core/loading/generate-chart-skeleton-data';
export { generateChartSkeletonData } from './core/loading/generate-chart-skeleton-data';
export type { ChartPhase, ChartStatus, LoadingStyle, YAxisOrientation } from './core/motion/phase';
export {
    DEFAULT_ANIMATION_DURATION_MS,
    DEFAULT_ANIMATION_EASING,
    DEFAULT_CHART_ENTER_TRANSITION,
    DEFAULT_CHART_STATUS,
    DEFAULT_Y_DOMAIN_TWEEN_MS,
    isChartInteractionPhase,
    resolveRestingChartPhase,
    resolveYAxisTickCount,
    Y_AXIS_DEFAULT_TICK_COUNT,
    Y_AXIS_MAX_TICK_COUNT,
    Y_AXIS_MIN_TICK_COUNT,
} from './core/motion/phase';
export type {
    LegacyPatternPresetId,
    PatternPresetFamily,
    PatternPresetId,
    PatternPresetKey,
    PatternPresetMeta,
    PatternPresetOptions,
} from './core/pattern/pattern-preset-helpers';
export {
    isCirclePattern,
    isCirclesPattern,
    PATTERN_PRESET_IDS,
    PATTERN_PRESETS,
    patternPresetTileSize,
    resolvePatternPresetId,
} from './core/pattern/pattern-preset-helpers';
export type { IndicatorWidth, SpringConfig } from './core/types/cartesian';
export type { ChartConfigValue } from './core/types/context';
export type { ChartDownloadOptions, ChartExporter, ChartExportFormat, ChartExportOptions } from './core/types/export';
export type { GradientStop } from './core/types/gradients';
export type {
    LegendContextValue,
    LegendItem,
    LegendItemContextValue,
    LegendItemData,
    LegendLabelProps,
    LegendMarkerProps,
    LegendProgressProps,
    LegendValueProps,
} from './core/types/legend';
export type { ChartLoadingLabelProps } from './core/types/loading';
export type { PatternPresetProps } from './core/types/pattern';
export type { ChartStatFlowFormat } from './core/types/stat-flow';
export type { DateTickerProps, TooltipDotProps, TooltipIndicatorProps, TooltipRow } from './core/types/tooltip';
export type { ChartExportButtonProps } from './export';
// Export: a chart as a PNG or a standalone SVG file (core/export/*)
export { ChartExportButton, createChartExporter, useChartExport } from './export';
export type { ChartConfigProviderProps } from './kit/cartesian/chart-config';
// Configuration and lifecycle
export {
    ChartConfigProvider,
    StaticChartPreviewProvider,
    useChartConfig,
    useStaticChartPreview,
} from './kit/cartesian/chart-config';
// Accessibility: any chart's data as an HTML table (visually hidden, or behind a "View as table" toggle)
export { ChartDataTable } from './kit/data-table';
export type { LinearGradientProps, RadialGradientProps } from './kit/gradients';
// Fills: gradients and patterns
export {
    GradientDarkgreenGreen,
    GradientLightgreenGreen,
    GradientOrangeRed,
    GradientPinkBlue,
    GradientPinkRed,
    GradientPurpleOrange,
    GradientPurpleTeal,
    GradientSteelPurple,
    GradientTealBlue,
    LinearGradient,
    RadialGradient,
} from './kit/gradients';
export type { ChartLegendProps } from './kit/legend/chart-legend';
// Legend
export { ChartLegend } from './kit/legend/chart-legend';
export { ChartLegendHoverProvider, useChartLegendHover } from './kit/legend/legend';
export type {
    LegendItemProps,
    LegendProps,
} from './kit/legend/legend-compose';
export {
    Legend,
    LegendItemComponent,
    LegendLabel,
    LegendMarker,
    LegendProgress,
    LegendValue,
    legendCssVars,
    useLegend,
    useLegendItem,
} from './kit/legend/legend-compose';
export { CirclesImpl as PatternCircles } from './kit/pattern/pattern-circles';
export { PatternLines } from './kit/pattern/pattern-lines-view';
export type { PatternTileProps } from './kit/pattern/pattern-preset';
export { PatternPreset, PatternTile } from './kit/pattern/pattern-preset';
export { renderPatternPreset } from './kit/pattern/pattern-preset-render';
export { PatternHexagons } from './kit/pattern/pattern-public-hexagons';
export { WavesImpl as PatternWaves } from './kit/pattern/pattern-waves';
export { TooltipDot, TooltipIndicator } from './kit/tooltip/tooltip-carriers';
export type {
    MarkerTooltipContentProps,
    MarkerTooltipItem,
    TooltipBoxProps,
    TooltipContentProps,
} from './kit/tooltip/tooltip-primitives';
export { DateTicker, MarkerTooltipContent, TooltipBox, TooltipContent } from './kit/tooltip/tooltip-primitives';
// Tooltip
export type { ChartTooltipProps } from './kit/types';
export type { LineLoadingPulseMode, LineLoadingPulseStrokeProps } from './line-loading-pulse';
export { LineLoadingPulseStroke } from './line-loading-pulse';
export type { BarLoadingSkeletonProps, LineLoadingSweepProps } from './loading-sweep';
// Loading and entrance
export { BarLoadingSkeleton, LineLoadingSweep } from './loading-sweep';

// ---------------------------------------------------------------------------
// Hooks and context
// ---------------------------------------------------------------------------

export {
    chartCssVars,
    defaultScatterColors,
} from './core/cartesian/chart-context';
export type {
    LineConfig,
    Margin,
    TooltipData,
} from './core/types/context';
export type {
    ChartContextValue,
    ChartHoverContextValue,
    ChartStableContextValue,
} from './kit/cartesian/chart-context';
export {
    ChartProvider,
    useChart,
    useChartHover,
    useChartStable,
    useYScale,
} from './kit/cartesian/chart-context';

// ---------------------------------------------------------------------------
// Utilities (scales, projections, bklit-ui helper functions)
// ---------------------------------------------------------------------------

export { DEFAULT_Y_AXIS_ID } from './core/cartesian/series';
export type { YDomain, YDomainOverride } from './core/cartesian/y-domain-utils';
export {
    applyYDomainOverride,
    computeYDomainsByAxis,
    getPrimaryYScale,
    isLoadingChromePhase,
    isYDomainTweenPhase,
    mergeYDomainRecords,
    niceYDomain,
    resolveFloatingYDomain,
    shouldTweenYDomain,
} from './core/cartesian/y-domain-utils';
export type { ChartScaleVars } from './core/css-vars';
export {
    CHART_SCALE_VARS,
    chartScaleCssVars,
} from './core/css-vars';
export type { ComputeReferenceAreaRectOptions, IndicatorFadeGradientStop, VerticalFadeSides } from './core/helpers';
export {
    computeReferenceAreaRect,
    DEFAULT_CHART_LIFECYCLE,
    getSeriesMarkerVisualExtent,
    indicatorFadeGradientStops,
    mergeProjectionXDomainMax,
    mergeProjectionYDomain,
    resolveLineLoadingPulseMode,
    resolveTooltipBoxMotion,
    resolveVerticalFadeSides,
    splitProfitLossSegments,
} from './core/helpers';
export { getSkeletonHeights } from './core/markup/loading';
export {
    PROFIT_LOSS_LEGEND_ITEMS,
    PROFIT_LOSS_NEGATIVE_COLOR,
    PROFIT_LOSS_POSITIVE_COLOR,
    PROFIT_LOSS_TOOLTIP_LABEL_FALLBACK,
    profitLossColor,
    resolveProfitLossTooltipLabel,
} from './core/profit-loss';
export type {
    BuildProjectionPathOptions,
    ProjectionAutoMethod,
    ProjectionCurveKind,
    ProjectionMode,
    ProjectionPathDensity,
} from './core/projection-utils';
export {
    buildHorizontalTangentBezierPath,
    buildProjectionPath,
    computeProjectionAnchorTangentSlope,
    projectionDateExtents,
    projectionValueExtents,
} from './core/projection-utils';

// ---------------------------------------------------------------------------
// Distribution charts (core/distribution/), one barrel per family
// ---------------------------------------------------------------------------

export type {
    BeeswarmAxisProps,
    BeeswarmChartLoadingProps,
    BeeswarmChartProps,
    BeeswarmPoint,
    BeeswarmProps,
    BeeswarmTooltipProps,
} from './beeswarm';
// Beeswarm
export {
    Beeswarm,
    BeeswarmChart,
    BeeswarmChartLoading,
    BeeswarmTooltip,
    BeeswarmXAxis,
    BeeswarmYAxis,
} from './beeswarm';
export type {
    BoxPlotAxisProps,
    BoxPlotChartLoadingProps,
    BoxPlotChartProps,
    BoxPlotPoint,
    BoxPlotProps,
    BoxPlotSummary,
    BoxPlotTooltipProps,
} from './box-plot';
// BoxPlot
export { BoxPlot, BoxPlotChart, BoxPlotChartLoading, BoxPlotTooltip, BoxPlotXAxis, BoxPlotYAxis } from './box-plot';
export * from './bump';
export * from './dumbbell';
export type {
    EcdfAxisProps,
    EcdfChartLoadingProps,
    EcdfChartProps,
    EcdfPoint,
    EcdfPointSeries,
    EcdfProps,
    EcdfTooltipProps,
} from './ecdf';
// Ecdf
export { Ecdf, EcdfChart, EcdfChartLoading, EcdfTooltip, EcdfXAxis, EcdfYAxis } from './ecdf';
export * from './error-bar';
// The plot families (core/plot): one barrel each.
export * from './gantt';
export type {
    HistogramAxisProps,
    HistogramChartLoadingProps,
    HistogramChartProps,
    HistogramPoint,
    HistogramPointSeries,
    HistogramProps,
    HistogramTooltipProps,
} from './histogram';
// Histogram
export {
    Histogram,
    HistogramChart,
    HistogramChartLoading,
    HistogramTooltip,
    HistogramXAxis,
    HistogramYAxis,
} from './histogram';
export * from './lollipop';
export * from './ribbon';
export type {
    RidgelineAxisProps,
    RidgelineChartLoadingProps,
    RidgelineChartProps,
    RidgelinePoint,
    RidgelineProps,
    RidgelineTooltipProps,
} from './ridgeline';
// Ridgeline
export {
    Ridgeline,
    RidgelineChart,
    RidgelineChartLoading,
    RidgelineTooltip,
    RidgelineXAxis,
    RidgelineYAxis,
} from './ridgeline';
export * from './slope';
export type {
    ViolinAxisProps,
    ViolinChartLoadingProps,
    ViolinChartProps,
    ViolinPoint,
    ViolinProps,
    ViolinSummary,
    ViolinTooltipProps,
} from './violin';
// Violin
export { Violin, ViolinChart, ViolinChartLoading, ViolinTooltip, ViolinXAxis, ViolinYAxis } from './violin';
export * from './waterfall';
