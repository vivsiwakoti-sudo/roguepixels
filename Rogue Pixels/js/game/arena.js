export class Arena {
    constructor({
        width,
        height,
        wallThickness,
        wallColor,
        floorTileWidth,
        floorTileHeight,
        floorMortarColor,
        floorColors,
        floorSpeckleColors,
    }) {
        this.width = width;
        this.height = height;
        this.wallColor = wallColor;
        this.floorTileWidth = floorTileWidth;
        this.floorTileHeight = floorTileHeight;
        this.floorMortarColor = floorMortarColor;
        this.floorColors = floorColors;
        this.floorSpeckleColors = floorSpeckleColors;

        this.innerBounds = {
            left: wallThickness,
            top: wallThickness,
            right: width - wallThickness,
            bottom: height - wallThickness,
        };
        this.floorStones = this.createFloorStones();
    }

    clamp(entity) {
        const b = this.innerBounds;
        entity.x = Math.min(Math.max(entity.x, b.left), b.right - entity.width);
        entity.y = Math.min(Math.max(entity.y, b.top), b.bottom - entity.height);
    }

    render(ctx) {
        const { left, top, right, bottom } = this.innerBounds;

        ctx.fillStyle = this.wallColor;
        ctx.fillRect(0, 0, this.width, this.height);

        ctx.fillStyle = this.floorMortarColor;
        ctx.fillRect(left, top, right - left, bottom - top);

        ctx.save();
        ctx.beginPath();
        ctx.rect(left, top, right - left, bottom - top);
        ctx.clip();
        for (const stone of this.floorStones) {
            ctx.fillStyle = stone.color;
            ctx.fillRect(stone.x, stone.y, stone.width, stone.height);
            ctx.fillStyle = '#586a6d';
            ctx.fillRect(stone.x + 2, stone.y + 1, stone.width - 4, 1);
            ctx.fillStyle = '#263438';
            ctx.fillRect(stone.x + 2, stone.y + stone.height - 2, stone.width - 4, 1);

            for (const speckle of stone.speckles) {
                ctx.fillStyle = speckle.color;
                ctx.fillRect(speckle.x, speckle.y, speckle.width, speckle.height);
            }
        }
        ctx.restore();
    }

    createFloorStones() {
        const { left, top, right, bottom } = this.innerBounds;
        const columns = Math.ceil((right - left) / this.floorTileWidth) + 2;
        const rows = Math.ceil((bottom - top) / this.floorTileHeight);
        const stones = [];

        for (let row = 0; row < rows; row++) {
            const stagger = row % 2 === 0 ? 0 : this.floorTileWidth / 2;
            for (let column = -1; column < columns; column++) {
                const seed = row * columns + column;
                const baseX = left + column * this.floorTileWidth - stagger;
                const baseY = top + row * this.floorTileHeight;
                const insetX = 2 + Math.floor(floorNoise(seed, 1) * 2);
                const insetY = 2 + Math.floor(floorNoise(seed, 2) * 2);
                const stone = {
                    x: baseX + insetX,
                    y: baseY + insetY,
                    width: this.floorTileWidth - insetX - 1 + Math.floor(floorNoise(seed, 3) * 5),
                    height: this.floorTileHeight - insetY - 1 + Math.floor(floorNoise(seed, 4) * 4),
                    color: this.floorColors[Math.floor(floorNoise(seed, 5) * this.floorColors.length)],
                    speckles: [],
                };
                const speckleCount = 5 + Math.floor(floorNoise(seed, 6) * 5);

                for (let index = 0; index < speckleCount; index++) {
                    const speckleSeed = seed * 11 + index;
                    stone.speckles.push({
                        x: stone.x + 3 + Math.floor(floorNoise(speckleSeed, 7) * Math.max(1, stone.width - 7)),
                        y: stone.y + 3 + Math.floor(floorNoise(speckleSeed, 8) * Math.max(1, stone.height - 7)),
                        width: 1 + Math.floor(floorNoise(speckleSeed, 9) * 3),
                        height: 1 + Math.floor(floorNoise(speckleSeed, 10) * 2),
                        color: this.floorSpeckleColors[
                            Math.floor(floorNoise(speckleSeed, 11) * this.floorSpeckleColors.length)
                        ],
                    });
                }
                stones.push(stone);
            }
        }
        return stones;
    }
}

function floorNoise(seed, salt) {
    let value = Math.imul(seed + 1, 0x45d9f3b) ^ Math.imul(salt + 1, 0x119de1f3);
    value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
    value = Math.imul(value ^ (value >>> 16), 0x45d9f3b);
    return ((value ^ (value >>> 16)) >>> 0) / 4294967295;
}
