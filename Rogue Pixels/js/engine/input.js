// Keys and mouse buttons share one namespace of codes: KeyboardEvent.code values, plus
// 'Mouse0' (left), 'Mouse1' (middle), 'Mouse2' (right).
export class Input {
    constructor() {
        this.pressed = new Set();
        this.justPressed = new Set();
        this.justReleased = new Set();
        this.mouse = { clientX: 0, clientY: 0, known: false };

        window.addEventListener('keydown', (event) => {
            if (!event.repeat && !this.pressed.has(event.code)) this.justPressed.add(event.code);
            this.pressed.add(event.code);
        });
        window.addEventListener('keyup', (event) => {
            this.pressed.delete(event.code);
            this.justReleased.add(event.code);
        });
        window.addEventListener('mousedown', (event) => {
            const code = `Mouse${event.button}`;
            if (!this.pressed.has(code)) this.justPressed.add(code);
            this.pressed.add(code);
        });
        window.addEventListener('mouseup', (event) => {
            const code = `Mouse${event.button}`;
            this.pressed.delete(code);
            this.justReleased.add(code);
        });
        window.addEventListener('mousemove', (event) => {
            this.mouse.clientX = event.clientX;
            this.mouse.clientY = event.clientY;
            this.mouse.known = true;
        });
        // Right-click is a game input, so don't open the browser context menu.
        window.addEventListener('contextmenu', (event) => event.preventDefault());
        // Losing focus can swallow keyup events, so drop held keys to avoid stuck movement.
        window.addEventListener('blur', () => this.pressed.clear());
    }

    isDown(code) {
        return this.pressed.has(code);
    }

    // True only on the frame the code went down (the game loop calls flush() after each update).
    wasPressed(code) {
        return this.justPressed.has(code);
    }

    wasReleased(code) {
        return this.justReleased.has(code);
    }

    flush() {
        this.justPressed.clear();
        this.justReleased.clear();
    }
}
