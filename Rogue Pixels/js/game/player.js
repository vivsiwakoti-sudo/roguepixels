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
        this.animationTime = 0;
        this.isMoving = false;
        this.hitAnimationTimer = 0;
        this.deathAnimationTimer = 0;
        this.deathAnimationDuration = 0.52;
        this.hitDirection = { x: 0, y: -1 };
        this.onDamage = null;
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

    takeDamage(amount, kind = 'melee', source) {
        if (!this.canBeHit()) return;
        const previousHealth = this.health;
        this.health = Math.max(0, this.health - amount / this.resistance);
        this.invulnerabilityTimer = this.invulnerabilityDuration;
        this.hitAnimationTimer = 0.18;
        if (source) {
            const sourceX = source.center?.x ?? source.x;
            const sourceY = source.center?.y ?? source.y;
            const dx = this.center.x - sourceX;
            const dy = this.center.y - sourceY;
            const length = Math.hypot(dx, dy) || 1;
            this.hitDirection = { x: dx / length, y: dy / length };
        }
        if (previousHealth > 0 && this.health === 0) this.deathAnimationTimer = 0;
        this.onDamage?.({ kind, damageReceived: previousHealth - this.health });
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
        this.animationTime += dt;
        this.invulnerabilityTimer = Math.max(0, this.invulnerabilityTimer - dt);
        this.movementLockTimer = Math.max(0, this.movementLockTimer - dt);
        this.hitAnimationTimer = Math.max(0, this.hitAnimationTimer - dt);
        this.isMoving = false;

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

        if (dx !== 0 || dy !== 0) {
            this.facing = { x: dx, y: dy };
            this.isMoving = true;
        }

        moveWithCollision(this, dx * this.speed * dt, dy * this.speed * dt, blockers);
        arena.clamp(this);
    }

    updateDeathAnimation(dt) {
        if (!this.isAlive) {
            this.deathAnimationTimer = Math.min(this.deathAnimationDuration, this.deathAnimationTimer + dt);
        }
    }

    // hatColor gives the mage a hat in the active element's color.
    render(ctx, hatColor, weaponVisual) {
        const blinkHidden = this.isAlive && this.invulnerabilityTimer > 0
            && Math.floor(this.invulnerabilityTimer / BLINK_INTERVAL) % 2 === 0;
        const attack = weaponVisual?.attack;
        const attackPulse = attack ? Math.sin(attack.progress * Math.PI) : 0;
        const bobPhase = this.isMoving ? this.animationTime * 15 : this.animationTime * 3;
        let offsetX = this.isMoving ? 0 : Math.round(Math.sin(bobPhase) * 0.45);
        let offsetY = Math.round(Math.sin(bobPhase) * (this.isMoving ? 1 : 0.5));
        let scaleX = 1;
        let scaleY = 1;
        if (this.isAlive && this.hitAnimationTimer > 0) {
            const hitStrength = this.hitAnimationTimer / 0.18;
            offsetX += Math.round(this.hitDirection.x * hitStrength * 2);
            offsetY += Math.round(this.hitDirection.y * hitStrength);
            scaleX = 1.08;
            scaleY = 0.9;
        } else if (this.isAlive && attack) {
            const stylePower = weaponVisual.playstyle === 'Berserker' ? 1.3
                : weaponVisual.playstyle === 'Paladin' ? 0.75 : 1;
            const direction = weaponVisual.name === 'Dual Daggers'
                ? attack.direction ?? weaponVisual.direction ?? this.facing
                : attack.direction ?? this.facing;
            offsetX += Math.round(direction.x * attackPulse * stylePower);
            offsetY += Math.round(direction.y * attackPulse * stylePower);
            if (attack.slot === 'q') {
                scaleX = 1.08;
                scaleY = 0.92;
            } else if (attack.slot === 'm2' || attack.slot === 'r' || attack.slot === 'f') {
                scaleX = 0.94;
                scaleY = 1.06;
            } else if (attack.slot === 'e') {
                scaleX = 1 + attackPulse * 0.06;
                scaleY = 1 + attackPulse * 0.06;
            }
        } else if (!this.isAlive) {
            const progress = Math.min(1, this.deathAnimationTimer / this.deathAnimationDuration);
            scaleX = 1 - progress * 0.35;
            scaleY = 1 - progress * 0.72;
            offsetY += Math.round(progress * 3);
        }
        const visualState = weaponVisual
            ? {
                ...weaponVisual,
                playerOffset: { x: offsetX, y: offsetY },
                animationTime: this.animationTime,
                isMoving: this.isMoving,
            }
            : null;
        const drawWeapon = () => renderWeapon(ctx, this, visualState);
        if (blinkHidden) {
            drawWeapon();
            return;
        }
        const weaponDirection = visualState?.name === 'Dual Daggers'
            ? attack?.direction ?? visualState.direction
            : attack?.direction ?? this.facing;
        const weaponBehind = weaponDirection?.y < -0.35;
        if (weaponBehind) drawWeapon();

        const x = Math.round(this.x);
        const y = Math.round(this.y);
        const centerX = x + this.width / 2;
        const centerY = y + this.height / 2;
        ctx.save();
        ctx.translate(centerX + offsetX, centerY + offsetY);
        ctx.scale(scaleX, scaleY);
        ctx.translate(-centerX, -centerY);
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
        if (this.isMoving) {
            const step = Math.floor(this.animationTime * 15) % 2;
            ctx.fillStyle = '#0c2437';
            ctx.fillRect(x + 2 + step * 2, y + this.height - 1, 3, 2);
            ctx.fillRect(x + this.width - 5 - step * 2, y + this.height - 1, 3, 2);
        } else {
            const blinkFrame = Math.sin(this.animationTime * 2.1) > 0.985;
            if (blinkFrame) {
                ctx.fillStyle = this.appearance.body;
                ctx.fillRect(x + Math.floor(this.width / 2) - 1, y + 3, 2, 2);
            }
        }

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
