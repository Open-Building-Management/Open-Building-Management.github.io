// typewriter.js

export function typeWriterHuman({
    text,
    onUpdate,
    onComplete,
    minDelay = 30,
    maxDelay = 150
}) {
    let i = 0;
    let timer = null;

    function tick() {
        if (i >= text.length) {
            onComplete?.();
            return;
        }
        onUpdate(text.slice(0, ++i));
        if (i >= text.length) {
            onComplete?.();
            return;
        }

        const delay = minDelay + Math.random() * (maxDelay - minDelay);
        timer = setTimeout(tick, delay);
    }

    tick();
    return () => clearTimeout(timer);
}
