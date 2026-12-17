import { moveWithCollision } from '../engine/collision.js';

const BLINK_INTERVAL = 0.1; // seconds per on/off blink while invulnerable

export class Player {
    constructor({ x, y, width, height, speed, maxHealth, color, invulnerabilityDuration, resistance }) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.speed = speed;
        this.maxHealth = maxHealth;
        this.health = maxHealth;
        this.color = color;
        this.invulnerabilityDuration = invulnerabilityDuration;
        this.resistance = resistance;

        this.facing = { x: 0, y: 1 };
        this.invulnerabilityTimer = 0;
        this.movementLockTimer = 0; // set by moves like the dash that take over movement
    }

    get center() {
        return { x: this.x + this.width / 2, y: this.y + this.height / 2 };
    }

    get isAlive() {
        return this.health > 0;
    }

    canBeHit() {
        return this.isAlive && this.invulnerabilityTimer <= 0;
    }

    takeDamage(amount) {
        if (!this.canBeHit()) return;
        this.health = Math.max(0, this.health - amount / this.resistance);
        this.invulnerabilityTimer = this.invulnerabilityDuration;
    }

    // Used by upgrades. Raising max health also heals by the same amount; lowering it clamps current health.
    setStats({ maxHealth, speed, resistance, invulnerabilityDuration }) {
        const gained = Math.max(0, maxHealth - this.maxHealth);
        this.maxHealth = maxHealth;
        this.health = Math.min(maxHealth, this.health + gained);
        this.speed = speed;
        this.resistance = resistance;
        this.invulnerabilityDuration = invulnerabilityDuration;
    }

    lockMovement(duration) {
        this.movementLockTimer = Math.max(this.movementLockTimer, duration);
    }

    update(dt, input, arena, blockers) {
        this.invulnerabilityTimer = Math.max(0, this.invulnerabilityTimer - dt);
        this.movementLockTimer = Math.max(0, this.movementLockTimer - dt);

        if (!this.isAlive || this.movementLockTimer > 0) return;

        let dx = 0;
        let dy = 0;
        if (input.isDown('KeyA')) dx -= 1;
        if (input.isDown('KeyD')) dx += 1;
        if (input.isDown('KeyW')) dy -= 1;
        if (input.isDown('KeyS')) dy += 1;

        // Normalize diagonal input so moving diagonally isn't faster.
        if (dx !== 0 && dy !== 0) {
            dx *= Math.SQRT1_2;
            dy *= Math.SQRT1_2;
        }

        if (dx !== 0 || dy !== 0) this.facing = { x: dx, y: dy };

        moveWithCollision(this, dx * this.speed * dt, dy * this.speed * dt, blockers);
        arena.clamp(this);
    }

    render(ctx) {
        const blinkHidden = this.invulnerabilityTimer > 0
            && Math.floor(this.invulnerabilityTimer / BLINK_INTERVAL) % 2 === 0;

        // Draw at whole-pixel coordinates to keep the pixel-art grid crisp.
        if (!blinkHidden) {
            ctx.fillStyle = this.color;
            ctx.fillRect(Math.round(this.x), Math.round(this.y), this.width, this.height);
        }
    }
}
