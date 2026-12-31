import assert from 'node:assert/strict';
import { type TestContext, test } from 'node:test';
import { startAutoscroll } from '../../../resources/js/components/editor/static/presentation-autoscroll.ts';

function presentation(t: TestContext, start = 10) {
    let next: FrameRequestCallback | undefined;
    let top = start;
    const view = Object.assign(new EventTarget(), { scrollHeight: 600, clientHeight: 500 });
    Object.defineProperty(view, 'scrollTop', {
        get: () => top,
        set: (value: number) => {
            top = Math.round(value);
        },
    });
    const page = Object.assign(new EventTarget(), { hidden: false });
    const globals = {
        requestAnimationFrame: (fn: FrameRequestCallback) => {
            next = fn;
            return 1;
        },
        cancelAnimationFrame: () => {
            next = undefined;
        },
        document: page,
    };
    Object.assign(globalThis, globals);
    t.after(() => {
        for (const key of Object.keys(globals)) Reflect.deleteProperty(globalThis, key);
    });
    t.mock.method(performance, 'now', () => 0);
    const pause = t.mock.fn();
    const close = startAutoscroll(view as HTMLElement, 10, pause);
    function frame(ms: number) {
        const callback = next;
        next = undefined;
        callback?.(ms);
        return top;
    }
    return { view, page, pause, close, frame };
}

test('accumulates fractional pixels from the current position and caps long frame delays', (t) => {
    const { frame, close } = presentation(t);
    for (let i = 1; i <= 100; i++) frame(i * 10);
    assert.equal(frame(1000), 20);
    assert.equal(frame(9000), 21);
    close();
    assert.equal(frame(9100), 21);
});

test('stops at the document end and removes listeners on close', (t) => {
    const { frame, pause, close, view } = presentation(t, 99);
    assert.equal(frame(100), 100);
    close();
    view.dispatchEvent(new Event('wheel'));
    frame(200);
    assert.equal(pause.mock.callCount(), 1);
});

for (const event of ['touchmove', 'wheel', 'visibilitychange', 'scrollbar']) {
    test(`pauses on ${event}`, (t) => {
        const { frame, pause, close, view, page } = presentation(t);
        if (event === 'visibilitychange') {
            page.hidden = true;
            page.dispatchEvent(new Event(event));
        } else if (event === 'scrollbar') Object.assign(view, { scrollTop: 50 });
        else view.dispatchEvent(new Event(event));
        assert.equal(frame(100), event === 'scrollbar' ? 50 : 10);
        assert.equal(pause.mock.callCount(), 1);
        close();
    });
}
