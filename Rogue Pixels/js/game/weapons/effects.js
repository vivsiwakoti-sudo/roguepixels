import { moveWithCollision } from '../../engine/collision.js';
import { circleHitsRect, damageEnemies, degToRad, sectorHitsRect } from './geometry.js';

// Live attack effects. Each one has update(dt, world), render(ctx) and a `done` flag.
// world = { enemies, arena, spawn(effect) } is provided by Game each frame.

const SPIN_VISUAL_TAIL = 0.15; // seconds the spin blades stay visible after the last tick
const SPIN_SPEED = Math.PI * 16; // blade rotation in radians per second
const RAIN_STRIKE_DURATION = 0.15;

// Draws a pie slice centered on origin, facing dir.
function fillSector(ctx, origin, dir, radius, arc) {
    const base = Math.atan2(dir.y, dir.x);
    const half = degToRad(arc / 2);
    ctx.beginPath();
    ctx.moveTo(origin.x, origin.y);
    ctx.arc(origin.x, origin.y, radius, base - half, base + half);
    ctx.closePath();
    ctx.fill();
}

function fillDisc(ctx, center, radius) {
    ctx.beginPath();
    ctx.arc(center.x, center.y, radius, 0, Math.PI * 2);
    ctx.fill();
}

// One-time sector hit (sword slashes). After `delay` it lands, then fades out over `duration`.
export class ArcSlash {
    constructor({ origin, dir, range, arc, damage, delay = 0, duration, color }) {
        this.origin = origin;
        this.dir = dir;
        this.range = range;
        this.arc = arc;
        this.damage = damage;
        this.delay = delay;
        this.duration = duration;
        this.color = color;

        this.age = 0;
        this.landed = false;
        this.done = false;
        this.alreadyHit = new Set();
    }

    update(dt, world) {
        this.age += dt;
        if (!this.landed && this.age >= this.delay) {
            this.landed = true;
            damageEnemies(world.enemies, this.alreadyHit, this.damage,
                (enemy) => sectorHitsRect(this.origin, this.dir, this.range, this.arc, enemy));
        }
        if (this.age >= this.delay + this.duration) this.done = true;
    }

    render(ctx) {
        ctx.save();
        ctx.fillStyle = this.color;
        // Faint telegraph during the windup, then a fading flash on impact.
        ctx.globalAlpha = this.landed ? 1 - (this.age - this.delay) / this.duration : 0.2;
        fillSector(ctx, this.origin, this.dir, this.range, this.arc);
        ctx.restore();
    }
}

// Lunges the player along dir over `duration`, hitting everything the slice sweeps across.
export class DashSlash {
    constructor({ player, dir, distance, duration, range, arc, damage, color }) {
        this.player = player;
        this.dir = dir;
        this.distance = distance;
        this.duration = duration;
        this.range = range;
        this.arc = arc;
        this.damage = damage;
        this.color = color;

        this.age = 0;
        this.done = false;
        this.alreadyHit = new Set();
    }

    update(dt, world) {
        const step = Math.min(dt, this.duration - this.age);
        this.age += step;

        const distance = (this.distance * step) / this.duration;
        moveWithCollision(this.player, this.dir.x * distance, this.dir.y * distance, world.enemies);
        world.arena.clamp(this.player);

        const origin = this.player.center;
        damageEnemies(world.enemies, this.alreadyHit, this.damage,
            (enemy) => sectorHitsRect(origin, this.dir, this.range, this.arc, enemy));

        if (this.age >= this.duration) this.done = true;
    }

    render(ctx) {
        ctx.save();
        ctx.fillStyle = this.color;
        ctx.globalAlpha = 1 - this.age / this.duration;
        fillSector(ctx, this.player.center, this.dir, this.range, this.arc);
        ctx.restore();
    }
}

// Spins two blades around the player. Each tick hits everything in the radius once.
export class Spin {
    constructor({ player, damage, radius, hits, interval, color }) {
        this.player = player;
        this.damage = damage;
        this.radius = radius;
        this.hits = hits;
        this.interval = interval;
        this.color = color;

        this.age = 0;
        this.ticks = 0;
        this.lifetime = (hits - 1) * interval + SPIN_VISUAL_TAIL;
        this.done = false;
    }

    update(dt, world) {
        this.age += dt;
        while (this.ticks < this.hits && this.age >= this.ticks * this.interval) {
            this.ticks += 1;
            const center = this.player.center;
            damageEnemies(world.enemies, new Set(), this.damage,
                (enemy) => circleHitsRect(center, this.radius, enemy));
        }
        if (this.age >= this.lifetime) this.done = true;
    }

    render(ctx) {
        const { x, y } = this.player.center;
        const angle = this.age * SPIN_SPEED;
        ctx.save();
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 2;
        ctx.globalAlpha = Math.max(0, 1 - this.age / this.lifetime);
        ctx.beginPath();
        for (const offset of [0, Math.PI]) {
            ctx.moveTo(x, y);
            ctx.lineTo(x + Math.cos(angle + offset) * this.radius, y + Math.sin(angle + offset) * this.radius);
        }
        ctx.stroke();
        ctx.restore();
    }
}

// Area hit at a point (ground slams, explosions, rain strikes). Lands after `delay`, then fades.
export class Burst {
    constructor({ x, y, radius, damage, delay = 0, duration, color }) {
        this.center = { x, y };
        this.radius = radius;
        this.damage = damage;
        this.delay = delay;
        this.duration = duration;
        this.color = color;

        this.age = 0;
        this.landed = false;
        this.done = false;
        this.alreadyHit = new Set();
    }

    update(dt, world) {
        this.age += dt;
        if (!this.landed && this.age >= this.delay) {
            this.landed = true;
            damageEnemies(world.enemies, this.alreadyHit, this.damage,
                (enemy) => circleHitsRect(this.center, this.radius, enemy));
        }
        if (this.age >= this.delay + this.duration) this.done = true;
    }

    render(ctx) {
        ctx.save();
        ctx.fillStyle = this.color;
        ctx.globalAlpha = this.landed ? 1 - (this.age - this.delay) / this.duration : 0.2;
        fillDisc(ctx, this.center, this.radius);
        ctx.restore();
    }
}

// Sector that grows from origin to `range`. Each enemy is hit once, when the wavefront reaches it.
export class Shockwave {
    constructor({ origin, dir, range, arc, damage, duration, color }) {
        this.origin = origin;
        this.dir = dir;
        this.range = range;
        this.arc = arc;
        this.damage = damage;
        this.duration = duration;
        this.color = color;

        this.age = 0;
        this.done = false;
        this.alreadyHit = new Set();
    }

    get progress() {
        return Math.min(1, this.age / this.duration);
    }

    update(dt, world) {
        this.age += dt;
        const reach = this.range * this.progress;
        damageEnemies(world.enemies, this.alreadyHit, this.damage,
            (enemy) => sectorHitsRect(this.origin, this.dir, reach, this.arc, enemy));
        if (this.age >= this.duration) this.done = true;
    }

    render(ctx) {
        ctx.save();
        ctx.fillStyle = this.color;
        ctx.globalAlpha = 0.5 * (1 - this.progress);
        fillSector(ctx, this.origin, this.dir, this.range * this.progress, this.arc);
        ctx.restore();
    }
}

// Drops single-point strikes at random spots in a disc around center for `duration` seconds.
export class RainOfArrows {
    constructor({ center, radius, duration, interval, damage, strikeRadius, color }) {
        this.center = center;
        this.radius = radius;
        this.duration = duration;
        this.interval = interval;
        this.damage = damage;
        this.strikeRadius = strikeRadius;
        this.color = color;

        this.age = 0;
        this.nextStrikeAt = 0;
        this.done = false;
    }

    update(dt, world) {
        this.age += dt;
        while (this.nextStrikeAt < this.duration && this.age >= this.nextStrikeAt) {
            this.nextStrikeAt += this.interval;
            const angle = Math.random() * Math.PI * 2;
            const distance = this.radius * Math.sqrt(Math.random());
            // Clamp a zero-size point so strikes can't land outside the arena walls.
            const strike = {
                x: this.center.x + Math.cos(angle) * distance,
                y: this.center.y + Math.sin(angle) * distance,
                width: 0,
                height: 0,
            };
            world.arena.clamp(strike);
            world.spawn(new Burst({
                x: strike.x,
                y: strike.y,
                radius: this.strikeRadius,
                damage: this.damage,
                duration: RAIN_STRIKE_DURATION,
                color: this.color,
            }));
        }
        if (this.age >= this.duration) this.done = true;
    }

    render(ctx) {
        ctx.save();
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.5 * (1 - this.age / this.duration);
        ctx.beginPath();
        ctx.arc(this.center.x, this.center.y, this.radius, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
    }
}
