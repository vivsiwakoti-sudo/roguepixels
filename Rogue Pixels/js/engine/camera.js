export class Camera {
    constructor() {
        this.x = 0;
        this.y = 0;
    }

    follow(target, viewWidth, viewHeight, world) {
        const centerX = target.x + target.width / 2;
        const centerY = target.y + target.height / 2;

        // Rounding to whole pixels stops sprites from shimmering between pixel positions.
        this.x = Math.round(clampAxis(centerX - viewWidth / 2, world.width, viewWidth));
        this.y = Math.round(clampAxis(centerY - viewHeight / 2, world.height, viewHeight));
    }
}

function clampAxis(position, worldSize, viewSize) {
    if (worldSize <= viewSize) {
        return (worldSize - viewSize) / 2;
    }
    return Math.min(Math.max(position, 0), worldSize - viewSize);
}
