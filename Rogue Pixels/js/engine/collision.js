// Axis-aligned bounding box helpers. Rects are { x, y, width, height }.

export function intersects(a, b) {
    return a.x < b.x + b.width
        && a.x + a.width > b.x
        && a.y < b.y + b.height
        && a.y + a.height > b.y;
}

export function inflate(rect, amount) {
    return {
        x: rect.x - amount,
        y: rect.y - amount,
        width: rect.width + amount * 2,
        height: rect.height + amount * 2,
    };
}

// Moves body one axis at a time so that it slides along blockers instead of sticking to them.
export function moveWithCollision(body, dx, dy, blockers) {
    body.x += dx;
    if (blockers.some((other) => intersects(body, other))) body.x -= dx;

    body.y += dy;
    if (blockers.some((other) => intersects(body, other))) body.y -= dy;
}
