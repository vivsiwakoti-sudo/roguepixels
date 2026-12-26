import { intersects } from '../../engine/collision.js';
import { Burst } from './effects.js';
import { degToRad, hitEnemy, rotate } from './geometry.js';

const SIZE = 3;               // arrow head size in logical px (also its hit box)
const MAX_STEP = 2;           // px moved between collision checks, so fast arrows can't skip enemies
const TRAIL_LENGTH = 3;
const EXPLOSION_DURATION = 0.3;

// A flying arrow. `pierce` is how many enemies it passes through before stopping.
// It stops on walls, at maxDistance, or when out of pierce. If explosionRadius is set,
// it explodes where it stops.
export class Projectile {
    constructor({
        x, y, dir, speed, maxDistance, damage, pierce = 0, explosionRadius = 0, explosionDamage = 0,
        color, onHit, onEnd, splitDistance = 0, splitCount = 0, splitSpread = 18, splitDamageMultiplier = 0.55,
    }) {
        this.onHit = onHit;
        this.onEnd = onEnd;
        this.x = x;
        this.y = y;
        this.dir = dir;
        this.speed = speed;
        this.maxDistance = maxDistance;
        this.damage = damage;
        this.pierceLeft = pierce;
        this.explosionRadius = explosionRadius;
        this.explosionDamage = explosionDamage;
        this.color = color;
        this.splitDistance = splitDistance;
        this.splitCount = splitCount;
        this.splitSpread = splitSpread;
        this.splitDamageMultiplier = splitDamageMultiplier;

        this.traveled = 0;
        this.done = false;
        this.alreadyHit = new Set();
    }

    update(dt, world) {
        let remaining = this.speed * dt;
        while (remaining > 0 && !this.done) {
            const step = Math.min(remaining, MAX_STEP);
            remaining -= step;
            this.x += this.dir.x * step;
            this.y += this.dir.y * step;
            this.traveled += step;
            this.checkStop(world);
        }
    }

    checkStop(world) {
        const bounds = world.arena.innerBounds;
        const outside = this.x < bounds.left || this.x > bounds.right
            || this.y < bounds.top || this.y > bounds.bottom;
        if (outside || this.traveled >= this.maxDistance) {
            this.end(world);
            return;
        }

        const box = this.hitBox();
        for (const enemy of world.enemies) {
            if (!enemy.isAlive || this.alreadyHit.has(enemy) || !intersects(box, enemy)) continue;
            this.alreadyHit.add(enemy);
            hitEnemy(enemy, this.damage, this.onHit, { x: this.x, y: this.y });
            if (this.pierceLeft === 0) {
                this.end(world);
                return;
            }
            this.pierceLeft -= 1;
        }
        if (!this.done && this.splitDistance > 0 && this.splitCount > 1 && this.traveled >= this.splitDistance) {
            this.split(world);
        }
    }

    end(world) {
        this.done = true;
        if (this.explosionRadius > 0) {
            world.spawn(new Burst({
                x: this.x,
                y: this.y,
                radius: this.explosionRadius,
                damage: this.explosionDamage,
                duration: EXPLOSION_DURATION,
                color: this.color,
                onHit: this.onHit,
            }));
        }
        this.onEnd?.(world, { x: this.x, y: this.y });
    }

    split(world) {
        this.done = true;
        const remainingDistance = Math.max(MAX_STEP, this.maxDistance - this.traveled);
        const middle = (this.splitCount - 1) / 2;
        for (let index = 0; index < this.splitCount; index++) {
            const offset = (index - middle) * this.splitSpread;
            world.spawn(new Projectile({
                x: this.x,
                y: this.y,
                dir: rotate(this.dir, degToRad(offset)),
                speed: this.speed * 0.85,
                maxDistance: remainingDistance,
                damage: this.damage * this.splitDamageMultiplier,
                pierce: 0,
                color: this.color,
                onHit: this.onHit,
            }));
        }
    }

    hitBox() {
        return { x: this.x - SIZE / 2, y: this.y - SIZE / 2, width: SIZE, height: SIZE };
    }

    render(ctx) {
        ctx.save();
        ctx.fillStyle = this.color;
        for (let i = 1; i <= TRAIL_LENGTH; i++) {
            ctx.globalAlpha = 0.75 * (1 - i / (TRAIL_LENGTH + 1));
            const x = Math.round(this.x - this.dir.x * i * 2);
            const y = Math.round(this.y - this.dir.y * i * 2);
            ctx.fillRect(x - 1, y - 1, 3, 3);
        }
        ctx.globalAlpha = 1;
        const head = this.hitBox();
        ctx.fillStyle = this.color;
        ctx.fillRect(Math.round(head.x) - 1, Math.round(head.y) - 1, SIZE + 2, SIZE + 2);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(head.x), Math.round(head.y), SIZE, SIZE);
        ctx.restore();
    }
}

export class ArrowBurst {
    constructor({ x, y, dir, count, interval, speed, maxDistance, damage, color, onHit }) {
        this.origin = { x, y };
        this.dir = dir;
        this.count = count;
        this.interval = interval;
        this.speed = speed;
        this.maxDistance = maxDistance;
        this.damage = damage;
        this.color = color;
        this.onHit = onHit;
        this.age = 0;
        this.fired = 0;
        this.done = false;
    }

    update(dt, world) {
        this.age += dt;
        while (this.fired < this.count && this.age >= this.fired * this.interval) {
            this.fired += 1;
            world.spawn(new Projectile({
                ...this.origin,
                dir: this.dir,
                speed: this.speed,
                maxDistance: this.maxDistance,
                damage: this.damage,
                color: this.color,
                onHit: this.onHit,
            }));
        }
        if (this.fired >= this.count && this.age >= (this.count - 1) * this.interval + 0.12) this.done = true;
    }

    render(ctx) {
        const pulse = 0.45 + Math.sin(this.age * 32) * 0.2;
        ctx.save();
        ctx.globalAlpha = pulse;
        ctx.fillStyle = this.color;
        for (let index = this.fired; index < this.count; index++) {
            ctx.fillRect(
                Math.round(this.origin.x + this.dir.x * 8 - this.dir.y * index * 2) - 1,
                Math.round(this.origin.y + this.dir.y * 8 + this.dir.x * index * 2) - 1,
                3,
                2,
            );
        }
        ctx.restore();
    }
}
