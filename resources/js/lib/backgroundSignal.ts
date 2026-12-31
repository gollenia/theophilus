export function backgroundSignal(parent?: AbortSignal, timeoutMs = 15000) {
    const timeout = AbortSignal.timeout(timeoutMs);
    return parent ? AbortSignal.any([parent, timeout]) : timeout;
}
