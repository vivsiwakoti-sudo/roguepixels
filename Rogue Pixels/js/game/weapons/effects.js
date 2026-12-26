import { moveWithCollision } from '../../engine/collision.js';
import { circleHitsRect, damageEnemies, degToRad, rotate, sectorHitsRect } from './geometry.js';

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

function strokeSector(ctx, origin, dir, radius, arc) {
    const base = Math.atan2(dir.y, dir.x);
    const half = degToRad(arc / 2);
    const start = base - half;
    const end = base + half;
    ctx.beginPath();
    ctx.arc(origin.x, origin.y, radius, start, end);
    if (arc < 360) {
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(origin.x + Math.cos(start) * radius, origin.y + Math.sin(start) * radius);
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(origin.x + Math.cos(end) * radius, origin.y + Math.sin(end) * radius);
    }
    ctx.stroke();
}

function strokeRing(ctx, center, radius) {
    ctx.beginPath();
    ctx.arc(center.x, center.y, Math.max(0, radius), 0, Math.PI * 2);
    ctx.stroke();
}

export class Aegis {
    constructor({ player, duration, color }) {
        this.player = player;
        this.duration = duration;
        this.color = color;
        this.age = 0;
        this.done = false;
    }

    update(dt) {
        this.age += dt;
        if (this.age >= this.duration) this.done = true;
    }

    render(ctx) {
        const center = this.player.center;
        const pulse = 0.5 + Math.sin(this.age * Math.PI * 8) * 0.15;
        ctx.save();
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.8;
        strokeRing(ctx, center, 9 + pulse);
        ctx.strokeStyle = '#fff8e1';
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.9;
        strokeRing(ctx, center, 13 + pulse);

        ctx.fillStyle = this.color;
        for (let i = 0; i < 4; i++) {
            const angle = this.age * 2 + i * Math.PI / 2;
            const x = Math.round(center.x + Math.cos(angle) * 14);
            const y = Math.round(center.y + Math.sin(angle) * 14);
            ctx.fillRect(x - 1, y - 1, 3, 3);
        }
        ctx.restore();
    }
}

// One-time sector hit (sword slashes). After `delay` it lands, then fades out over `duration`.
export class ArcSlash {
    constructor({ origin, dir, range, arc, damage, delay = 0, duration, color, onHit }) {
        this.onHit = onHit;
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
                (enemy) => sectorHitsRect(this.origin, this.dir, this.range, this.arc, enemy), this.onHit, this.origin);
        }
        if (this.age >= this.delay + this.duration) this.done = true;
    }

    render(ctx) {
        ctx.save();
        ctx.fillStyle = this.color;
        ctx.globalAlpha = this.landed ? 0.65 * (1 - (this.age - this.delay) / this.duration) : 0.25;
        fillSector(ctx, this.origin, this.dir, this.range, this.arc);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.globalAlpha = this.landed ? 1 - (this.age - this.delay) / this.duration : 0.55;
        strokeSector(ctx, this.origin, this.dir, this.range, this.arc);
        ctx.restore();
    }
}

// Lunges the player along dir over `duration`, hitting everything the slice sweeps across.
export class DashSlash {
    constructor({ player, dir, distance, duration, range, arc, damage, color, onHit }) {
        this.onHit = onHit;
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
            (enemy) => sectorHitsRect(origin, this.dir, this.range, this.arc, enemy), this.onHit, origin);

        if (this.age >= this.duration) this.done = true;
    }

    render(ctx) {
        ctx.save();
        ctx.fillStyle = this.color;
        ctx.globalAlpha = 0.7 * (1 - this.age / this.duration);
        fillSector(ctx, this.player.center, this.dir, this.range, this.arc);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.globalAlpha = 1 - this.age / this.duration;
        strokeSector(ctx, this.player.center, this.dir, this.range, this.arc);
        ctx.restore();
    }
}

// Two separately timed cuts sweep across intersecting angles and can each hit once.
export class DaggerCrosscut {
    constructor({ origin, dir, range, arc, damage, delay = 0, duration, color, onHit }) {
        this.onHit = onHit;
        this.origin = origin;
        this.range = range;
        this.arc = arc;
        this.damage = damage;
        this.delay = delay;
        this.duration = duration;
        this.color = color;
        this.strikes = [
            { dir: rotate(dir, -degToRad(arc * 0.22)), at: delay + duration * 0.2, hit: new Set() },
            { dir: rotate(dir, degToRad(arc * 0.22)), at: delay + duration * 0.65, hit: new Set() },
        ];
        this.age = 0;
        this.done = false;
    }

    update(dt, world) {
        this.age += dt;
        for (const strike of this.strikes) {
            if (strike.landed || this.age < strike.at) continue;
            strike.landed = true;
            damageEnemies(world.enemies, strike.hit, this.damage,
                (enemy) => sectorHitsRect(this.origin, strike.dir, this.range, this.arc * 0.72, enemy),
                this.onHit, this.origin);
        }
        if (this.age >= this.delay + this.duration) this.done = true;
    }

    render(ctx) {
        ctx.save();
        ctx.translate(this.origin.x, this.origin.y);
        for (const [index, strike] of this.strikes.entries()) {
            const angle = Math.atan2(strike.dir.y, strike.dir.x);
            const progress = Math.max(0, Math.min(1, (this.age - strike.at) / this.duration));
            ctx.save();
            ctx.rotate(angle);
            ctx.globalAlpha = strike.landed ? 1 - progress : 0.3;
            ctx.strokeStyle = index === 0 ? '#ffffff' : this.color;
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.moveTo(5, -3);
            ctx.lineTo(this.range, 3);
            ctx.stroke();
            ctx.restore();
        }
        ctx.restore();
    }
}

// Dashes through space, then lands one focused cut at the endpoint.
export class DaggerStep {
    constructor({ player, dir, distance, dashDuration, slashDuration, range, arc, damage, color, onHit }) {
        this.onHit = onHit;
        this.player = player;
        this.dir = dir;
        this.distance = distance;
        this.dashDuration = dashDuration;
        this.slashDuration = slashDuration;
        this.range = range;
        this.arc = arc;
        this.damage = damage;
        this.color = color;
        this.age = 0;
        this.landed = false;
        this.done = false;
    }

    update(dt, world) {
        const step = Math.max(0, Math.min(dt, this.dashDuration - this.age));
        if (step > 0) {
            const distance = this.distance * step / this.dashDuration;
            moveWithCollision(this.player, this.dir.x * distance, this.dir.y * distance, world.enemies);
            world.arena.clamp(this.player);
        }
        this.age += dt;
        if (!this.landed && this.age >= this.dashDuration) {
            this.landed = true;
            const origin = this.player.center;
            damageEnemies(world.enemies, new Set(), this.damage,
                (enemy) => sectorHitsRect(origin, this.dir, this.range, this.arc, enemy), this.onHit, origin);
        }
        if (this.age >= this.dashDuration + this.slashDuration) this.done = true;
    }

    render(ctx) {
        const center = this.player.center;
        const dashProgress = Math.min(1, this.age / this.dashDuration);
        ctx.save();
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 3;
        ctx.globalAlpha = 0.65 * (1 - dashProgress);
        ctx.beginPath();
        ctx.moveTo(center.x - this.dir.x * this.distance * dashProgress,
            center.y - this.dir.y * this.distance * dashProgress);
        ctx.lineTo(center.x, center.y);
        ctx.stroke();
        if (this.landed) {
            ctx.globalAlpha = Math.max(0, 1 - (this.age - this.dashDuration) / this.slashDuration);
            ctx.fillStyle = this.color;
            fillSector(ctx, center, this.dir, this.range, this.arc);
        }
        ctx.restore();
    }
}

// Spins two blades around the player. Each tick hits everything in the radius once.
export class Spin {
    constructor({ player, damage, radius, hits, interval, color, onHit }) {
        this.onHit = onHit;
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
                (enemy) => circleHitsRect(center, this.radius, enemy), this.onHit, center);
        }
        if (this.age >= this.lifetime) this.done = true;
    }

    render(ctx) {
        const { x, y } = this.player.center;
        const angle = this.age * SPIN_SPEED;
        ctx.save();
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.45 * Math.max(0, 1 - this.age / this.lifetime);
        strokeRing(ctx, { x, y }, this.radius * 0.72);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.globalAlpha = Math.max(0, 1 - this.age / this.lifetime);
        ctx.beginPath();
        for (const offset of [0, Math.PI]) {
            ctx.moveTo(x, y);
            ctx.lineTo(x + Math.cos(angle + offset) * this.radius, y + Math.sin(angle + offset) * this.radius);
        }
        ctx.stroke();
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 1;
        ctx.stroke();
        ctx.fillStyle = '#ffffff';
        for (const offset of [0, Math.PI]) {
            const tipX = Math.round(x + Math.cos(angle + offset) * this.radius);
            const tipY = Math.round(y + Math.sin(angle + offset) * this.radius);
            ctx.fillRect(tipX - 1, tipY - 1, 3, 3);
        }
        ctx.restore();
    }
}

// The daggers orbit the player and only hit near each blade, rather than filling the whole radius.
export class DaggerOrbit {
    constructor({ player, damage, radius, hits, interval, color, onHit }) {
        this.onHit = onHit;
        this.player = player;
        this.damage = damage;
        this.radius = radius;
        this.hits = hits;
        this.interval = interval;
        this.color = color;
        this.age = 0;
        this.ticks = 0;
        this.bladeAngle = 0;
        this.lifetime = (hits - 1) * interval + SPIN_VISUAL_TAIL;
        this.done = false;
    }

    update(dt, world) {
        this.age += dt;
        while (this.ticks < this.hits && this.age >= this.ticks * this.interval) {
            this.bladeAngle = this.ticks * Math.PI * 2 / this.hits;
            this.ticks += 1;
            const center = this.player.center;
            const bladeRadius = this.radius * 0.72;
            const hitRadius = Math.max(4, this.radius * 0.2);
            for (const offset of [0, Math.PI]) {
                const blade = {
                    x: center.x + Math.cos(this.bladeAngle + offset) * bladeRadius,
                    y: center.y + Math.sin(this.bladeAngle + offset) * bladeRadius,
                };
                damageEnemies(world.enemies, new Set(), this.damage,
                    (enemy) => circleHitsRect(blade, hitRadius, enemy), this.onHit, center);
            }
        }
        if (this.age >= this.lifetime) this.done = true;
    }

    render(ctx) {
        const center = this.player.center;
        const angle = this.age / this.lifetime * Math.PI * 2;
        ctx.save();
        ctx.globalAlpha = 0.8 * Math.max(0, 1 - this.age / this.lifetime);
        for (const offset of [0, Math.PI]) {
            const bladeAngle = angle + offset;
            const x = center.x + Math.cos(bladeAngle) * this.radius * 0.72;
            const y = center.y + Math.sin(bladeAngle) * this.radius * 0.72;
            ctx.strokeStyle = this.color;
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(center.x, center.y);
            ctx.lineTo(x, y);
            ctx.stroke();
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(Math.round(x) - 1, Math.round(y) - 1, 3, 3);
        }
        ctx.restore();
    }
}

// Repeated close-range strikes hit each nearby enemy once per dagger stroke.
export class DaggerFlurry {
    constructor({ player, damage, radius, hits, interval, color, onHit }) {
        this.onHit = onHit;
        this.player = player;
        this.damage = damage;
        this.radius = radius;
        this.hits = hits;
        this.interval = interval;
        this.color = color;

        this.age = 0;
        this.ticks = 0;
        this.lifetime = (hits - 1) * interval + 0.14;
        this.done = false;
    }

    update(dt, world) {
        this.age += dt;
        while (this.ticks < this.hits && this.age >= this.ticks * this.interval) {
            this.ticks += 1;
            const center = this.player.center;
            damageEnemies(world.enemies, new Set(), this.damage,
                (enemy) => circleHitsRect(center, this.radius, enemy), this.onHit, center);
        }
        if (this.age >= this.lifetime) this.done = true;
    }

    render(ctx) {
        const { x, y } = this.player.center;
        const progress = Math.min(1, this.age / this.lifetime);
        const slashCount = 3;
        ctx.save();
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.75 * (1 - progress);
        for (let index = 0; index < slashCount; index++) {
            const angle = (this.ticks * 0.72) + (index * Math.PI / slashCount);
            const inner = this.radius * 0.25;
            const outer = this.radius * (0.55 + (index % 2) * 0.25);
            ctx.beginPath();
            ctx.moveTo(x + Math.cos(angle) * inner, y + Math.sin(angle) * inner);
            ctx.lineTo(x + Math.cos(angle) * outer, y + Math.sin(angle) * outer);
            ctx.stroke();
        }
        ctx.restore();
    }
}

// Area hit at a point (ground slams, explosions, rain strikes). Lands after `delay`, then fades.
export class Burst {
    constructor({ x, y, radius, damage, delay = 0, duration, color, onHit, source }) {
        this.onHit = onHit;
        this.source = source ?? { x, y };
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
                (enemy) => circleHitsRect(this.center, this.radius, enemy), this.onHit, this.source);
        }
        if (this.age >= this.delay + this.duration) this.done = true;
    }

    render(ctx) {
        const impactAge = Math.max(0, this.age - this.delay);
        const progress = Math.min(1, impactAge / this.duration);
        ctx.save();
        ctx.fillStyle = this.color;
        if (!this.landed) {
            ctx.globalAlpha = 0.35;
            fillDisc(ctx, this.center, this.radius * 0.65);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1;
            ctx.globalAlpha = 0.8;
            strokeRing(ctx, this.center, this.radius * 0.65);
        } else {
            ctx.globalAlpha = 0.25 * (1 - progress);
            fillDisc(ctx, this.center, this.radius * (0.25 + progress * 0.4));
            ctx.strokeStyle = this.color;
            ctx.lineWidth = 2;
            ctx.globalAlpha = 1 - progress;
            strokeRing(ctx, this.center, this.radius * progress);
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1;
            ctx.globalAlpha = 0.8 * (1 - progress);
            strokeRing(ctx, this.center, this.radius * progress * 0.72);
        }
        ctx.restore();
    }
}

export class HammerBurst extends Burst {
    render(ctx) {
        super.render(ctx);
        if (!this.landed) return;

        const progress = Math.min(1, (this.age - this.delay) / this.duration);
        const reach = Math.max(4, Math.round(Math.min(this.radius * 0.32, 18)));
        ctx.save();
        ctx.globalAlpha = 1 - progress;
        ctx.fillStyle = this.color;
        for (let ray = 0; ray < 8; ray++) {
            const angle = ray * Math.PI / 4;
            for (let step = 1; step <= 4; step++) {
                const distance = reach * step / 4;
                const x = Math.round(this.center.x + Math.cos(angle) * distance);
                const y = Math.round(this.center.y + Math.sin(angle) * distance);
                ctx.fillRect(x, y, step % 2 === 0 ? 2 : 1, 2);
            }
        }
        ctx.fillStyle = '#fff4cf';
        ctx.fillRect(Math.round(this.center.x) - 1, Math.round(this.center.y) - 1, 3, 3);
        ctx.restore();
    }
}

export class MagicBurst extends Burst {
    constructor(options) {
        super(options);
        this.playstyle = options.playstyle;
    }

    render(ctx) {
        super.render(ctx);
        const progress = Math.min(1, Math.max(0, (this.age - this.delay) / this.duration));
        const colors = {
            Berserker: '#ff7043',
            Balanced: '#80deea',
            Mage: '#b388ff',
            Paladin: '#ffd45a',
        };
        ctx.save();
        ctx.globalAlpha = (this.landed ? 1 - progress : 0.75) * 0.9;
        ctx.fillStyle = colors[this.playstyle] ?? this.color;
        const radius = this.radius * (this.landed ? 0.35 + progress * 0.65 : 0.65);
        for (let index = 0; index < 8; index++) {
            const angle = index * Math.PI / 4 + progress * 0.3;
            const x = Math.round(this.center.x + Math.cos(angle) * radius * 0.7);
            const y = Math.round(this.center.y + Math.sin(angle) * radius * 0.7);
            ctx.fillRect(x - 1, y - 1, 3, 3);
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(this.center.x) - 1, Math.round(this.center.y) - 1, 3, 3);
        ctx.restore();
    }
}

export class MagicZone {
    constructor({ center, radius, duration, interval, damage, color, playstyle, onHit }) {
        this.center = center;
        this.radius = radius;
        this.duration = duration;
        this.interval = interval;
        this.damage = damage;
        this.color = color;
        this.playstyle = playstyle;
        this.onHit = onHit;
        this.age = 0;
        this.nextTick = 0;
        this.done = false;
    }

    update(dt, world) {
        this.age += dt;
        while (this.nextTick < this.duration && this.age >= this.nextTick) {
            this.nextTick += this.interval;
            damageEnemies(world.enemies, new Set(), this.damage,
                (enemy) => circleHitsRect(this.center, this.radius, enemy), this.onHit, this.center);
        }
        if (this.age >= this.duration) this.done = true;
    }

    render(ctx) {
        const progress = Math.min(1, this.age / this.duration);
        const colors = {
            Berserker: '#ff7043',
            Balanced: '#80deea',
            Mage: '#b388ff',
            Paladin: '#ffd45a',
        };
        ctx.save();
        ctx.globalAlpha = 0.5 + Math.sin(this.age * 8) * 0.12;
        ctx.strokeStyle = colors[this.playstyle] ?? this.color;
        ctx.lineWidth = 2;
        strokeRing(ctx, this.center, this.radius);
        ctx.globalAlpha = 0.14 + Math.sin(this.age * 8) * 0.04;
        ctx.fillStyle = this.color;
        fillDisc(ctx, this.center, this.radius);
        ctx.globalAlpha = 0.75;
        ctx.fillStyle = '#ffffff';
        for (let index = 0; index < 4; index++) {
            const angle = this.age * (this.playstyle === 'Berserker' ? -1 : 1) + index * Math.PI / 2;
            const x = Math.round(this.center.x + Math.cos(angle) * this.radius * 0.82);
            const y = Math.round(this.center.y + Math.sin(angle) * this.radius * 0.82);
            ctx.fillRect(x - 1, y - 1, 3, 3);
        }
        ctx.globalAlpha = 1 - progress;
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        strokeRing(ctx, this.center, this.radius * (0.42 + progress * 0.2));
        ctx.restore();
    }
}

export class MagicStorm {
    constructor({ center, radius, duration, interval, strikeRadius, damage, color, playstyle, onHit }) {
        this.center = center;
        this.radius = radius;
        this.duration = duration;
        this.interval = interval;
        this.strikeRadius = strikeRadius;
        this.damage = damage;
        this.color = color;
        this.playstyle = playstyle;
        this.onHit = onHit;
        this.age = 0;
        this.nextStrike = 0;
        this.done = false;
    }

    update(dt, world) {
        this.age += dt;
        while (this.nextStrike < this.duration && this.age >= this.nextStrike) {
            this.nextStrike += this.interval;
            const targets = world.enemies.filter((enemy) => enemy.isAlive
                && Math.hypot(enemy.x + enemy.width / 2 - this.center.x, enemy.y + enemy.height / 2 - this.center.y) <= this.radius);
            let strike;
            if (targets.length > 0 && Math.random() < 0.75) {
                const target = targets[Math.floor(Math.random() * targets.length)];
                strike = { x: target.x + target.width / 2, y: target.y + target.height / 2, width: 0, height: 0 };
            } else {
                const angle = Math.random() * Math.PI * 2;
                const distance = this.radius * Math.sqrt(Math.random());
                strike = {
                    x: this.center.x + Math.cos(angle) * distance,
                    y: this.center.y + Math.sin(angle) * distance,
                    width: 0,
                    height: 0,
                };
            }
            world.arena.clamp(strike);
            world.spawn(new MagicBurst({
                x: strike.x,
                y: strike.y,
                radius: this.strikeRadius,
                damage: this.damage,
                duration: 0.24,
                color: this.color,
                playstyle: this.playstyle,
                onHit: this.onHit,
            }));
        }
        if (this.age >= this.duration) this.done = true;
    }

    render(ctx) {
        const progress = Math.min(1, this.age / this.duration);
        const colors = {
            Berserker: '#ff7043',
            Balanced: '#80deea',
            Mage: '#b388ff',
            Paladin: '#ffd45a',
        };
        ctx.save();
        ctx.globalAlpha = 0.28 * (1 - progress);
        ctx.strokeStyle = colors[this.playstyle] ?? this.color;
        ctx.lineWidth = 2;
        strokeRing(ctx, this.center, this.radius);
        ctx.globalAlpha = 0.8 * (1 - progress);
        ctx.fillStyle = '#ffffff';
        for (let index = 0; index < 6; index++) {
            const angle = this.age * 2 + index * Math.PI / 3;
            const x = Math.round(this.center.x + Math.cos(angle) * this.radius * 0.86);
            const y = Math.round(this.center.y + Math.sin(angle) * this.radius * 0.86);
            ctx.fillRect(x - 1, y - 1, 3, 3);
        }
        ctx.restore();
    }
}

// Sector that grows from origin to `range`. Each enemy is hit once, when the wavefront reaches it.
export class Shockwave {
    constructor({ origin, dir, range, arc, damage, duration, color, onHit }) {
        this.onHit = onHit;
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
            (enemy) => sectorHitsRect(this.origin, this.dir, reach, this.arc, enemy), this.onHit, this.origin);
        if (this.age >= this.duration) this.done = true;
    }

    render(ctx) {
        const reach = this.range * this.progress;
        ctx.save();
        ctx.fillStyle = this.color;
        ctx.globalAlpha = 0.25 * (1 - this.progress);
        fillSector(ctx, this.origin, this.dir, reach, this.arc);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2;
        ctx.globalAlpha = 0.9 * (1 - this.progress);
        strokeSector(ctx, this.origin, this.dir, reach, this.arc);
        ctx.restore();
    }
}

// Drops single-point strikes at random spots in a disc around center for `duration` seconds.
export class RainOfArrows {
    constructor({ center, radius, duration, interval, damage, strikeRadius, color, onHit }) {
        this.onHit = onHit;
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
                onHit: this.onHit,
            }));
        }
        if (this.age >= this.duration) this.done = true;
    }

    render(ctx) {
        ctx.save();
        ctx.strokeStyle = this.color;
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.35 * (1 - this.age / this.duration);
        strokeRing(ctx, this.center, this.radius);
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.globalAlpha = 0.65 * (1 - this.age / this.duration);
        strokeRing(ctx, this.center, this.radius * 0.94);
        ctx.restore();
    }
}
