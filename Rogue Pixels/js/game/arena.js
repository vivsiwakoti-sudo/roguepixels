export class Arena {
    constructor({ width, height, wallThickness, tileSize, wallColor, floorColors }) {
        this.width = width;
        this.height = height;
        this.tileSize = tileSize;
        this.wallColor = wallColor;
        this.floorColors = floorColors;

        this.innerBounds = {
            left: wallThickness,
            top: wallThickness,
            right: width - wallThickness,
            bottom: height - wallThickness,
        };
    }

    clamp(entity) {
        const b = this.innerBounds;
        entity.x = Math.min(Math.max(entity.x, b.left), b.right - entity.width);
        entity.y = Math.min(Math.max(entity.y, b.top), b.bottom - entity.height);
    }

    render(ctx) {
        const { left, top, right, bottom } = this.innerBounds;
        const tile = this.tileSize;

        ctx.fillStyle = this.wallColor;
        ctx.fillRect(0, 0, this.width, this.height);

        for (let ty = top; ty < bottom; ty += tile) {
            for (let tx = left; tx < right; tx += tile) {
                const checker = ((tx - left) / tile + (ty - top) / tile) % 2;
                ctx.fillStyle = this.floorColors[checker];
                ctx.fillRect(tx, ty, Math.min(tile, right - tx), Math.min(tile, bottom - ty));
            }
        }
    }
}
