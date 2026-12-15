export function sliderTicks(min: number, max: number, step: number, ticks: boolean | number[]): number[] {
    if (!Number.isFinite(min) || !Number.isFinite(max) || max <= min || !ticks) return [];
    if (Array.isArray(ticks))
        return [...new Set(ticks.filter((value) => Number.isFinite(value) && value >= min && value <= max))].sort(
            (a, b) => a - b,
        );
    if (!Number.isFinite(step) || step <= 0) return [];

    const steps = Math.floor((max - min) / step + 1e-10);
    if (!Number.isSafeInteger(steps)) return [min, max];
    const stride = Math.max(1, Math.ceil(steps / 100));
    const values: number[] = [];
    for (let index = 0; index <= steps; index += stride) {
        const value = min + index * step;
        values.push(Math.abs(value) < Math.abs(step) * 1e-10 ? 0 : Number(value.toPrecision(12)));
    }
    if (values[values.length - 1] !== max) values.push(max);
    return values;
}
