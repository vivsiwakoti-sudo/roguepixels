import { inflate, intersects, moveWithCollision } from '../engine/collision.js';

const HEALTH_BAR_HEIGHT = 2;
const HEALTH_BAR_OFFSET = 4; // gap between the enemy's top edge and its health bar
const HEALTH_BAR_BACKGROUND = '#1b1b1b';
const HEALTH_BAR_FILL = '#66bb6a';

// Uses the player's base stats (not live values) so upgrades later don't silently rebalance enemies.
export function deriveEnemyStats(definition, playerBase) {
    return {
        maxHealth: playerBase.maxHealth * definition.healthMultiplier,
        speed: playerBase.speed * definition.speedMultiplier,
        damage: playerBase.attackDamage * definition.damageMultiplier,
    };
}

// scaling multiplies the derived health and damage, so stages can make enemies tougher without changing their base stats.
export function createEnemy(definition, playerBase, x, y, scaling = { health: 1, damage: 1 }) {
    const stats = deriveEnemyStats(definition, playerBase);
    return new Enemy({
        x,
        y,
        width: definition.width,
        height: definition.height,
        color: definition.color,
        accentColor: definition.accentColor,
        attackRange: definition.attackRange,
        attackCooldown: definition.attackCooldown,
        speed: stats.speed,
        maxHealth: stats.maxHealth * scaling.health,
        damage: stats.damage * scaling.damage,
    });
}

export class Enemy {
    constructor({ x, y, width, height, color, accentColor, maxHealth, speed, damage, attackRange, attackCooldown }) {
        this.x = x;
        this.y = y;
        this.width = width;
        this.height = height;
        this.color = color;
        this.accentColor = accentColor;

        this.maxHealth = maxHealth;
        this.health = maxHealth;
        this.speed = speed;
        this.damage = damage;
        this.attackRange = attackRange;
        this.attackCooldown = attackCooldown;

        this.attackTimer = 0;

        this.burnTimer = 0;
        this.burnDamage = 0; // per second
        this.slowTimer = 0;
        this.slowFactor = 1;
        this.stunTimer = 0;
    }

    get isAlive() {
        return this.health > 0;
    }

    takeDamage(amount) {
        this.health = Math.max(0, this.health - amount);
    }

    // Re-applying a status refreshes it rather than stacking.
    applyStatus({ burnDamage, burnDuration, slow, slowDuration, stunDuration }) {
        if (burnDuration) {
            this.burnDamage = this.burnTimer > 0 ? Math.max(this.burnDamage, burnDamage) : burnDamage;
            this.burnTimer = Math.max(this.burnTimer, burnDuration);
        }
        if (slowDuration) {
            this.slowFactor = this.slowTimer > 0 ? Math.min(this.slowFactor, slow) : slow;
            this.slowTimer = Math.max(this.slowTimer, slowDuration);
        }
        if (stunDuration) this.stunTimer = Math.max(this.stunTimer, stunDuration);
    }

    update(dt, target, arena, blockers) {
        this.attackTimer = Math.max(0, this.attackTimer - dt);

        const stunned = this.stunTimer > 0;
        const speed = this.slowTimer > 0 ? this.speed * this.slowFactor : this.speed;
        if (this.burnTimer > 0) this.takeDamage(this.burnDamage * Math.min(dt, this.burnTimer));
        this.burnTimer = Math.max(0, this.burnTimer - dt);
        this.slowTimer = Math.max(0, this.slowTimer - dt);
        this.stunTimer = Math.max(0, this.stunTimer - dt);
        if (stunned || !this.isAlive) return;

        const dx = (target.x + target.width / 2) - (this.x + this.width / 2);
        const dy = (target.y + target.height / 2) - (this.y + this.height / 2);
        const distance = Math.hypot(dx, dy);
        if (distance > 0) {
            const step = speed * dt;
            moveWithCollision(this, (dx / distance) * step, (dy / distance) * step, blockers);
            arena.clamp(this);
        }

        // Only attack when the player can be hit, so the attack isn't wasted during invulnerability.
        if (this.attackTimer <= 0 && target.canBeHit() && intersects(inflate(this, this.attackRange), target)) {
            target.takeDamage(this.damage);
            this.attackTimer = this.attackCooldown;
        }
    }

    render(ctx) {
        const x = Math.round(this.x);
        const y = Math.round(this.y);
        ctx.fillStyle = '#1b1118';
        ctx.fillRect(x - 1, y - 1, this.width + 2, this.height + 2);
        if (this.accentColor) {
            ctx.fillStyle = this.accentColor;
            ctx.fillRect(x - 2, y - 2, this.width + 4, this.height + 4);
        }
        ctx.fillStyle = this.color;
        ctx.fillRect(x, y, this.width, this.height);

        const eyeY = y + Math.max(2, Math.floor(this.height / 3));
        const eyeGap = Math.max(3, Math.floor(this.width / 4));
        ctx.fillStyle = this.accentColor ? '#fff3b0' : '#ffcdd2';
        ctx.fillRect(x + Math.floor(this.width / 2) - eyeGap - 1, eyeY, 2, 2);
        ctx.fillRect(x + Math.floor(this.width / 2) + eyeGap - 1, eyeY, 2, 2);
        ctx.fillStyle = '#31121b';
        ctx.fillRect(x + Math.floor(this.width / 2) - 2, y + Math.floor(this.height * 2 / 3), 4, 2);

        if (this.slowTimer > 0) {
            ctx.fillStyle = 'rgba(129, 212, 250, 0.55)';
            ctx.fillRect(x, y, this.width, this.height);
        }
        if (this.burnTimer > 0) {
            const flicker = Math.floor(this.burnTimer * 12) % 2;
            ctx.fillStyle = '#ff9800';
            ctx.fillRect(x + 1 + flicker, y + this.height - 4, 2, 4);
            ctx.fillRect(x + this.width - 3 - flicker, y + this.height - 6, 2, 6);
            ctx.fillStyle = '#ffeb3b';
            ctx.fillRect(x + Math.floor(this.width / 2) - 1, y + this.height - 3 - flicker, 2, 3);
        }
        if (this.stunTimer > 0) {
            ctx.fillStyle = '#fff59d';
            for (const offset of [-5, 0, 5]) {
                ctx.fillRect(x + Math.floor(this.width / 2) + offset - 1, y - HEALTH_BAR_OFFSET - 4, 2, 2);
            }
        }

        const barY = y - HEALTH_BAR_OFFSET;
        const ratio = Math.max(0, this.health / this.maxHealth);
        ctx.fillStyle = HEALTH_BAR_BACKGROUND;
        ctx.fillRect(x, barY, this.width, HEALTH_BAR_HEIGHT);
        ctx.fillStyle = HEALTH_BAR_FILL;
        ctx.fillRect(x, barY, Math.round(this.width * ratio), HEALTH_BAR_HEIGHT);
    }
}
