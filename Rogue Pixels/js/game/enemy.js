import { inflate, intersects, moveWithCollision } from '../engine/collision.js';
import { EnemyProjectile } from './enemyProjectile.js';

const HEALTH_BAR_HEIGHT = 2;
const HEALTH_BAR_OFFSET = 4; // gap between the enemy's top edge and its health bar
const HEALTH_BAR_BACKGROUND = '#1b1b1b';
const HEALTH_BAR_FILL = '#66bb6a';
const BOSS_HEALTH_BAR_HEIGHT = 4;
const BOSS_HEALTH_BAR_WIDTH = 72;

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
        boss: definition.boss,
        archetype: definition.archetype,
        behavior: definition.behavior,
    });
}

export class Enemy {
    constructor({
        x,
        y,
        width,
        height,
        color,
        accentColor,
        maxHealth,
        speed,
        damage,
        attackRange,
        attackCooldown,
        boss,
        archetype,
        behavior,
    }) {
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
        this.archetype = archetype ?? 'basic';
        this.behavior = behavior ?? { movement: 'chase' };
        this.boss = boss ?? null;
        this.patternPhase = 'cooldown';
        this.patternTimer = this.boss?.attackPattern.cooldown ?? 0;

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

    update(dt, target, arena, blockers, spawnEffect) {
        this.attackTimer = Math.max(0, this.attackTimer - dt);

        const stunned = this.stunTimer > 0;
        const speed = this.slowTimer > 0 ? this.speed * this.slowFactor : this.speed;
        if (this.burnTimer > 0) this.takeDamage(this.burnDamage * Math.min(dt, this.burnTimer));
        this.burnTimer = Math.max(0, this.burnTimer - dt);
        this.slowTimer = Math.max(0, this.slowTimer - dt);
        this.stunTimer = Math.max(0, this.stunTimer - dt);
        if (stunned || !this.isAlive) return;

        const speedMultiplier = this.updateBossPattern(dt, target);
        const dx = (target.x + target.width / 2) - (this.x + this.width / 2);
        const dy = (target.y + target.height / 2) - (this.y + this.height / 2);
        const distance = Math.hypot(dx, dy);
        let movementDirection = 1;
        if (this.behavior.movement === 'keepDistance') {
            const minimumDistance = this.behavior.preferredDistance - this.behavior.distanceTolerance;
            const maximumDistance = this.behavior.preferredDistance + this.behavior.distanceTolerance;
            if (distance < minimumDistance) movementDirection = -1;
            else if (distance <= maximumDistance) movementDirection = 0;
        }
        if (distance > 0 && movementDirection !== 0) {
            const step = speed * speedMultiplier * dt;
            moveWithCollision(
                this,
                (dx / distance) * step * movementDirection,
                (dy / distance) * step * movementDirection,
                blockers,
            );
            arena.clamp(this);
        }

        if (this.archetype === 'ranger') {
            if (this.attackTimer <= 0) {
                if (typeof spawnEffect !== 'function') {
                    throw new Error('Ranged enemies require an effect spawn callback');
                }
                const aimX = target.x + target.width / 2 - (this.x + this.width / 2);
                const aimY = target.y + target.height / 2 - (this.y + this.height / 2);
                const aimLength = Math.hypot(aimX, aimY) || 1;
                spawnEffect(new EnemyProjectile({
                    x: this.x + this.width / 2,
                    y: this.y + this.height / 2,
                    direction: { x: aimX / aimLength, y: aimY / aimLength },
                    speed: this.behavior.projectileSpeed,
                    damage: this.damage,
                    color: this.behavior.projectileColor,
                }));
                this.attackTimer = this.attackCooldown;
            }
            return;
        }

        // Only attack when the player can be hit, so the attack isn't wasted during invulnerability.
        const chargeBonus = this.boss?.attackPattern.type === 'charge' && this.patternPhase === 'active'
            ? this.boss.attackPattern.rangeBonus
            : 0;
        if (this.attackTimer <= 0 && target.canBeHit() && intersects(inflate(this, this.attackRange + chargeBonus), target)) {
            target.takeDamage(this.damage);
            this.attackTimer = this.attackCooldown;
        }
    }

    updateBossPattern(dt, target) {
        if (!this.boss) return 1;

        const pattern = this.boss.attackPattern;
        this.patternTimer -= dt;
        if (this.patternTimer > 0) return this.patternPhase === 'active' ? pattern.speedMultiplier : 1;

        if (this.patternPhase === 'cooldown') {
            this.patternPhase = 'windup';
            this.patternTimer = pattern.windup;
        } else if (this.patternPhase === 'windup') {
            if (pattern.type === 'pulse') {
                const centerX = this.x + this.width / 2;
                const centerY = this.y + this.height / 2;
                const nearestX = Math.max(target.x, Math.min(centerX, target.x + target.width));
                const nearestY = Math.max(target.y, Math.min(centerY, target.y + target.height));
                if (Math.hypot(centerX - nearestX, centerY - nearestY) <= pattern.radius && target.canBeHit()) {
                    target.takeDamage(this.damage * pattern.damageMultiplier);
                }
                this.patternPhase = 'cooldown';
                this.patternTimer = pattern.cooldown;
            } else {
                this.patternPhase = 'active';
                this.patternTimer = pattern.duration;
            }
        } else {
            this.patternPhase = 'cooldown';
            this.patternTimer = pattern.cooldown;
        }

        return this.patternPhase === 'active' ? pattern.speedMultiplier : 1;
    }

    render(ctx) {
        const x = Math.round(this.x);
        const y = Math.round(this.y);
        if (this.boss && this.patternPhase === 'windup') {
            const pattern = this.boss.attackPattern;
            ctx.save();
            ctx.strokeStyle = '#fff59d';
            ctx.lineWidth = 2;
            if (pattern.type === 'pulse') {
                ctx.beginPath();
                ctx.arc(x + this.width / 2, y + this.height / 2, pattern.radius, 0, Math.PI * 2);
                ctx.stroke();
            } else {
                ctx.strokeRect(x - 4, y - 4, this.width + 8, this.height + 8);
            }
            ctx.restore();
        }
        ctx.fillStyle = '#1b1118';
        ctx.fillRect(x - 1, y - 1, this.width + 2, this.height + 2);
        if (this.accentColor) {
            ctx.fillStyle = this.accentColor;
            ctx.fillRect(x - 2, y - 2, this.width + 4, this.height + 4);
        }
        ctx.fillStyle = this.color;
        ctx.fillRect(x, y, this.width, this.height);

        if (this.archetype === 'runner') {
            ctx.fillStyle = '#fff176';
            ctx.fillRect(x + 2, y + 3, 2, this.height - 6);
            ctx.fillRect(x + this.width - 4, y + 3, 2, this.height - 6);
            ctx.fillStyle = '#3e2723';
            ctx.fillRect(x + 3, y + 5, 2, 2);
            ctx.fillRect(x + this.width - 5, y + 5, 2, 2);
            ctx.fillStyle = '#ff7043';
            ctx.fillRect(x - 3, y + this.height - 4, 3, 2);
            ctx.fillRect(x + this.width, y + this.height - 4, 3, 2);
        } else if (this.archetype === 'tank') {
            ctx.fillStyle = '#455a64';
            ctx.fillRect(x + 3, y + 3, this.width - 6, this.height - 6);
            ctx.fillStyle = '#cfd8dc';
            ctx.fillRect(x + 4, y + 3, this.width - 8, 2);
            ctx.fillRect(x + 3, y + 5, 2, this.height - 10);
            ctx.fillStyle = '#ff8a65';
            ctx.fillRect(x + 6, y + 8, 3, 2);
            ctx.fillRect(x + this.width - 9, y + 8, 3, 2);
            ctx.fillStyle = '#263238';
            ctx.fillRect(x + 7, y + this.height - 6, this.width - 14, 2);
        } else if (this.archetype === 'ranger') {
            ctx.fillStyle = '#263238';
            ctx.fillRect(x + 2, y + 2, this.width - 4, 3);
            ctx.fillStyle = '#ffcc80';
            ctx.fillRect(x + 4, y + 6, 2, 2);
            ctx.fillRect(x + this.width - 6, y + 6, 2, 2);
            ctx.fillStyle = '#ffe082';
            ctx.fillRect(x + this.width - 1, y + 4, 2, this.height - 5);
            ctx.fillRect(x + this.width + 1, y + 4, 1, 2);
            ctx.fillRect(x + this.width + 1, y + this.height - 3, 1, 2);
        } else {
            const eyeY = y + Math.max(2, Math.floor(this.height / 3));
            const eyeGap = Math.max(3, Math.floor(this.width / 4));
            ctx.fillStyle = this.accentColor ? '#fff3b0' : '#ffcdd2';
            ctx.fillRect(x + Math.floor(this.width / 2) - eyeGap - 1, eyeY, 2, 2);
            ctx.fillRect(x + Math.floor(this.width / 2) + eyeGap - 1, eyeY, 2, 2);
            ctx.fillStyle = '#31121b';
            ctx.fillRect(x + Math.floor(this.width / 2) - 2, y + Math.floor(this.height * 2 / 3), 4, 2);
        }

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

        const isBoss = this.boss !== null;
        const barWidth = isBoss ? Math.max(this.width, BOSS_HEALTH_BAR_WIDTH) : this.width;
        const barHeight = isBoss ? BOSS_HEALTH_BAR_HEIGHT : HEALTH_BAR_HEIGHT;
        const barX = x + Math.floor((this.width - barWidth) / 2);
        const barY = y - (isBoss ? HEALTH_BAR_OFFSET + 4 : HEALTH_BAR_OFFSET);
        const ratio = Math.max(0, this.health / this.maxHealth);
        ctx.fillStyle = HEALTH_BAR_BACKGROUND;
        ctx.fillRect(barX, barY, barWidth, barHeight);
        ctx.fillStyle = HEALTH_BAR_FILL;
        ctx.fillRect(barX, barY, Math.round(barWidth * ratio), barHeight);
    }
}
