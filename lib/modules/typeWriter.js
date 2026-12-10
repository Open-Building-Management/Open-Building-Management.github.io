// typeWriter.js

export function typeWriterHuman({
    text,
    onUpdate,
    minDelay = 30,
    maxDelay = 150
}) {
    let i = 0;
    let timer = null;

    function tick() {
        if (i >= text.length) return;

        onUpdate(text.slice(0, ++i));

        const delay = minDelay + Math.random() * (maxDelay - minDelay);
        timer = setTimeout(tick, delay);
    }

    tick();

    return () => clearTimeout(timer);
}
