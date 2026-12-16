export class Display {
    constructor(canvas, pixelScale) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.pixelScale = pixelScale;
        this.width = 0;
        this.height = 0;

        window.addEventListener('resize', () => this.resize());
        this.resize();
    }

    // Converts a mouse position (client pixels) to logical canvas pixels.
    toLogical(clientX, clientY) {
        const rect = this.canvas.getBoundingClientRect();
        return {
            x: (clientX - rect.left) * (this.width / rect.width),
            y: (clientY - rect.top) * (this.height / rect.height),
        };
    }

    resize() {
        const scale = this.pixelScale;
        this.width = Math.max(1, Math.floor(window.innerWidth / scale));
        this.height = Math.max(1, Math.floor(window.innerHeight / scale));

        this.canvas.width = this.width;
        this.canvas.height = this.height;
        // Whole-number CSS sizes keep every logical pixel the same size on screen.
        this.canvas.style.width = `${this.width * scale}px`;
        this.canvas.style.height = `${this.height * scale}px`;

        // Resizing the canvas resets its context state, so smoothing must be disabled again.
        this.ctx.imageSmoothingEnabled = false;
    }
}
