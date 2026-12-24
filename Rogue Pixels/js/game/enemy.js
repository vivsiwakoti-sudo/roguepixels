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
    }

    get isAlive() {
        return this.health > 0;
    }

    takeDamage(amount) {
        this.health = Math.max(0, this.health - amount);
    }

    update(dt, target, arena, blockers) {
        this.attackTimer = Math.max(0, this.attackTimer - dt);

        const dx = (target.x + target.width / 2) - (this.x + this.width / 2);
        const dy = (target.y + target.height / 2) - (this.y + this.height / 2);
        const distance = Math.hypot(dx, dy);
        if (distance > 0) {
            const step = this.speed * dt;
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
        if (this.accentColor) {
            ctx.fillStyle = this.accentColor;
            ctx.fillRect(x - 2, y - 2, this.width + 4, this.height + 4);
        }
        ctx.fillStyle = this.color;
        ctx.fillRect(x, y, this.width, this.height);

        const barY = y - HEALTH_BAR_OFFSET;
        const ratio = Math.max(0, this.health / this.maxHealth);
        ctx.fillStyle = HEALTH_BAR_BACKGROUND;
        ctx.fillRect(x, barY, this.width, HEALTH_BAR_HEIGHT);
        ctx.fillStyle = HEALTH_BAR_FILL;
        ctx.fillRect(x, barY, Math.round(this.width * ratio), HEALTH_BAR_HEIGHT);
    }
}
