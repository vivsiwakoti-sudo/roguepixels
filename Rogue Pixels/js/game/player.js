import { moveWithCollision } from '../engine/collision.js';
import { renderWeapon } from './weapons/weaponVisuals.js';

const BLINK_INTERVAL = 0.1; // seconds per on/off blink while invulnerable

export class Player {
    constructor({ x, y, width, height, speed, maxHealth, color, appearance, invulnerabilityDuration, resistance }) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.speed = speed;
        this.maxHealth = maxHealth;
        this.health = maxHealth;
        this.color = color;
        this.appearance = appearance ?? { body: color, light: '#a5eaff', trim: '#ffffff', style: 'balanced' };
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

    heal(amount) {
        if (this.isAlive) this.health = Math.min(this.maxHealth, this.health + amount);
    }

    grantInvulnerability(duration) {
        this.invulnerabilityTimer = Math.max(this.invulnerabilityTimer, duration);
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

    // hatColor gives the mage a hat in the active element's color.
    render(ctx, hatColor, weaponVisual) {
        const blinkHidden = this.invulnerabilityTimer > 0
            && Math.floor(this.invulnerabilityTimer / BLINK_INTERVAL) % 2 === 0;

        const drawWeapon = () => renderWeapon(ctx, this, weaponVisual);
        if (blinkHidden) {
            drawWeapon();
            return;
        }
        const weaponBehind = weaponVisual?.direction?.y < -0.35;
        if (weaponBehind) drawWeapon();

        const x = Math.round(this.x);
        const y = Math.round(this.y);
        ctx.save();
        ctx.fillStyle = '#102335';
        ctx.fillRect(x - 1, y + 1, this.width + 2, this.height + 2);
        ctx.fillStyle = '#183d58';
        ctx.fillRect(x - 1, y - 1, this.width + 2, this.height + 2);
        ctx.fillStyle = this.appearance.body;
        ctx.fillRect(x, y, this.width, this.height);

        ctx.fillStyle = this.appearance.light;
        ctx.fillRect(x + 2, y + 2, this.width - 4, 2);
        ctx.fillStyle = '#0c2437';
        ctx.fillRect(x + 2, y + this.height - 3, this.width - 4, 2);

        if (this.appearance.style === 'berserker') {
            ctx.fillStyle = this.appearance.trim;
            ctx.fillRect(x + 1, y + 1, 3, 2);
            ctx.fillRect(x + this.width - 4, y + 1, 3, 2);
            ctx.fillStyle = '#751d25';
            ctx.fillRect(x + 2, y + this.height - 5, this.width - 4, 2);
        } else if (this.appearance.style === 'paladin') {
            ctx.fillStyle = this.appearance.trim;
            ctx.fillRect(x + Math.floor(this.width / 2) - 1, y + 4, 2, 5);
            ctx.fillRect(x + Math.floor(this.width / 2) - 3, y + 5, 6, 2);
        } else if (this.appearance.style === 'mage') {
            ctx.fillStyle = this.appearance.trim;
            ctx.fillRect(x + 1, y + this.height - 5, this.width - 2, 1);
            ctx.fillRect(x + Math.floor(this.width / 2) - 1, y + this.height - 6, 2, 3);
        } else {
            ctx.fillStyle = this.appearance.trim;
            ctx.fillRect(x + 2, y + 5, this.width - 4, 1);
        }

        const eyeX = Math.round(x + this.width / 2 + this.facing.x * 2) - 1;
        const eyeY = Math.round(y + this.height / 2 + this.facing.y * 2) - 1;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(eyeX, eyeY, 2, 2);

        if (hatColor) {
            ctx.fillStyle = '#102335';
            ctx.fillRect(x - 3, y - 2, this.width + 6, 3);
            ctx.fillStyle = hatColor;
            ctx.fillRect(x - 2, y - 1, this.width + 4, 1);
            ctx.fillRect(x + 2, y - 4, this.width - 4, 3);
            ctx.fillRect(x + 4, y - 7, this.width - 8, 3);
            ctx.fillRect(x + 5, y - 9, 2, 2);
        }

        if (this.invulnerabilityTimer > 0) {
            ctx.strokeStyle = this.appearance.trim;
            ctx.lineWidth = 1;
            ctx.strokeRect(x - 2, y - 2, this.width + 4, this.height + 4);
        }
        ctx.restore();
        if (!weaponBehind) drawWeapon();
    }
}
