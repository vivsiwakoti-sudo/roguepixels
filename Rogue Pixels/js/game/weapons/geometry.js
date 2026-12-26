// Hit-detection helpers for weapon attacks. Rects are { x, y, width, height }.

export function degToRad(degrees) {
    return (degrees * Math.PI) / 180;
}

export function rotate(dir, radians) {
    const cos = Math.cos(radians);
    const sin = Math.sin(radians);
    return { x: dir.x * cos - dir.y * sin, y: dir.x * sin + dir.y * cos };
}

// Returns a unit vector, or null for a zero-length vector.
export function normalize(vector) {
    const length = Math.hypot(vector.x, vector.y);
    return length > 0 ? { x: vector.x / length, y: vector.y / length } : null;
}

function nearestPointOnRect(point, rect) {
    return {
        x: Math.min(Math.max(point.x, rect.x), rect.x + rect.width),
        y: Math.min(Math.max(point.y, rect.y), rect.y + rect.height),
    };
}

export function circleHitsRect(center, radius, rect) {
    const nearest = nearestPointOnRect(center, rect);
    return Math.hypot(nearest.x - center.x, nearest.y - center.y) <= radius;
}

export function lineHitsRect(origin, dir, length, width, rect) {
    const dx = rect.x + rect.width / 2 - origin.x;
    const dy = rect.y + rect.height / 2 - origin.y;
    const along = dx * dir.x + dy * dir.y;
    const across = -dx * dir.y + dy * dir.x;
    const halfAlong = Math.abs(dir.x) * rect.width / 2 + Math.abs(dir.y) * rect.height / 2;
    const halfAcross = Math.abs(dir.y) * rect.width / 2 + Math.abs(dir.x) * rect.height / 2;
    return along + halfAlong >= 0 && along - halfAlong <= length
        && across + halfAcross >= -width / 2 && across - halfAcross <= width / 2;
}

// Pie-slice test. `arc` is the full opening angle in degrees, centered on `dir` (a unit vector).
// The rect counts as hit if its nearest point is inside the range and the angle.
export function sectorHitsRect(origin, dir, range, arc, rect) {
    const nearest = nearestPointOnRect(origin, rect);
    const dx = nearest.x - origin.x;
    const dy = nearest.y - origin.y;
    const distance = Math.hypot(dx, dy);
    if (distance > range) return false;
    if (distance === 0) return true; // origin is inside the rect

    const cosHalfArc = Math.cos(degToRad(arc / 2));
    return (dx * dir.x + dy * dir.y) / distance >= cosHalfArc;
}

// onHit(enemy, damageDealt) applies an attack's extra effects, such as burn or lifesteal.
export function hitEnemy(enemy, damage, onHit, source, knockbackMultiplier = 1) {
    const before = enemy.health;
    enemy.takeDamage(damage, 'normal', source, knockbackMultiplier);
    onHit?.(enemy, before - enemy.health);
}

// Damages each living enemy that passes `test` at most once per attack, tracked in `alreadyHit`.
export function damageEnemies(enemies, alreadyHit, damage, test, onHit, source, knockbackMultiplier = 1) {
    for (const enemy of enemies) {
        if (!enemy.isAlive || alreadyHit.has(enemy) || !test(enemy)) continue;
        hitEnemy(enemy, damage, onHit, source, knockbackMultiplier);
        alreadyHit.add(enemy);
    }
}
