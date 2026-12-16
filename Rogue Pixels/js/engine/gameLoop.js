const MAX_DELTA_SECONDS = 0.1;

export class GameLoop {
    constructor({ update, render }) {
        this.update = update;
        this.render = render;
        this.lastTime = null;
        this.frame = this.frame.bind(this);
    }

    start() {
        requestAnimationFrame(this.frame);
    }

    frame(timestamp) {
        // Clamp large gaps (e.g. returning from a background tab) so nothing jumps.
        const dt = this.lastTime === null
            ? 0
            : Math.min((timestamp - this.lastTime) / 1000, MAX_DELTA_SECONDS);
        this.lastTime = timestamp;

        this.update(dt);
        this.render();

        requestAnimationFrame(this.frame);
    }
}
