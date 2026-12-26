import { inflate, intersects, moveWithCollision } from '../engine/collision.js';
import { EnemyProjectile } from './enemyProjectile.js';

const HEALTH_BAR_HEIGHT = 2;
const HEALTH_BAR_OFFSET = 4; // gap between the enemy's top edge and its health bar
const HEALTH_BAR_BACKGROUND = '#1b1b1b';
const HEALTH_BAR_FILL = '#66bb6a';
const BOSS_HEALTH_BAR_HEIGHT = 4;
const BOSS_HEALTH_BAR_WIDTH = 72;
const DAMAGE_NUMBER_DURATION = 0.42;
const DOT_NUMBER_MERGE_WINDOW = 0.2;
const MAX_DAMAGE_NUMBERS = 6;
const HIT_FLASH_DURATION = 0.1;
const KNOCKBACK_SPEED = 100;
const KNOCKBACK_DURATION = 0.12;
const DAMAGE_NUMBER_COLORS = {
    normal: '#fff59d',
    critical: '#ff7043',
    burn: '#ffab91',
    poison: '#a5d6a7',
};

// Uses the player's base stats (not live values) so upgrades later don't silently rebalance enemies.
export function deriveEnemyStats(definition, playerBase) {
    return {
        maxHealth: playerBase.maxHealth * definition.healthMultiplier,
        speed: playerBase.speed * definition.speedMultiplier,
        damage: playerBase.attackDamage * definition.damageMultiplier,
    };
}

// scaling multiplies the derived health and damage, so stages can make enemies tougher without changing their base stats.
export function createEnemy(definition, playerBase, x, y, scaling = { health: 1, damage: 1 }, typeId) {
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
        typeId: typeId ?? definition.typeId ?? definition.archetype ?? 'basic',
        archetype: definition.archetype,
        behavior: definition.behavior,
        statusResistance: definition.statusResistance,
        knockbackMultiplier: definition.knockbackMultiplier,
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
        typeId,
        archetype,
        behavior,
        statusResistance,
        knockbackMultiplier,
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
        this.statusResistance = statusResistance ?? {};
        this.knockbackMultiplier = knockbackMultiplier ?? 1;
        this.boss = boss ?? null;
        this.typeId = typeId ?? this.archetype;
        this.patternPhase = 'cooldown';
        this.patternTimer = this.boss?.attackPattern.cooldown ?? 0;

        this.attackTimer = 0;

        this.burnTimer = 0;
        this.burnDamage = 0; // per second
        this.poisonTimer = 0;
        this.poisonDamage = 0; // per second
        this.slowTimer = 0;
        this.slowFactor = 1;
        this.freezeTimer = 0;
        this.stunTimer = 0;
        this.hitFlashTimer = 0;
        this.knockbackX = 0;
        this.knockbackY = 0;
        this.knockbackTimer = 0;
        this.damageNumbers = [];
        this.animationTime = 0;
        this.isMoving = false;
        this.facingX = 0;
        this.facingY = 1;
        this.attackAnimationTimer = 0;
        this.attackAnimationDuration = 0.22;
        this.attackAnimationType = 'melee';
        this.onDamage = null;
        this.isDying = false;
        this.deathTimer = 0;
        this.deathDuration = this.boss ? 0.85 : this.archetype === 'tank' ? 0.58 : 0.42;
    }

    get isAlive() {
        return this.health > 0 && !this.isDying;
    }

    takeDamage(amount, type = 'normal', source, knockbackMultiplier = 1) {
        if (!this.isAlive || amount <= 0) return 0;
        const previousHealth = this.health;
        this.health = Math.max(0, this.health - amount);
        const damageDealt = previousHealth - this.health;
        if (damageDealt <= 0) return 0;

        this.addDamageNumber(damageDealt, type);
        if (type !== 'burn' && type !== 'poison') {
            this.hitFlashTimer = HIT_FLASH_DURATION;
            this.applyKnockback(source, knockbackMultiplier);
        }
        if (this.health === 0) this.beginDeath();
        this.onDamage?.({ type, damageDealt, source });
        return damageDealt;
    }

    // Re-applying a status refreshes it rather than stacking.
    applyStatus({ burnDamage, burnDuration, poisonDamage, poisonDuration, slow, slowDuration, freezeDuration, stunDuration }) {
        if (!this.isAlive) return;
        if (burnDamage > 0 && burnDuration > 0) {
            this.burnDamage = this.burnTimer > 0 ? Math.max(this.burnDamage, burnDamage) : burnDamage;
            this.burnTimer = Math.max(this.burnTimer, burnDuration);
        }
        if (poisonDamage > 0 && poisonDuration > 0) {
            this.poisonDamage = this.poisonTimer > 0 ? Math.max(this.poisonDamage, poisonDamage) : poisonDamage;
            this.poisonTimer = Math.max(this.poisonTimer, poisonDuration);
        }
        if (slowDuration > 0 && slow > 0) {
            this.slowFactor = this.slowTimer > 0 ? Math.min(this.slowFactor, slow) : slow;
            this.slowTimer = Math.max(this.slowTimer, this.resistedDuration('slow', slowDuration));
        }
        if (freezeDuration > 0) {
            this.freezeTimer = Math.max(this.freezeTimer, this.resistedDuration('freeze', freezeDuration));
        }
        if (stunDuration > 0) {
            this.stunTimer = Math.max(this.stunTimer, this.resistedDuration('stun', stunDuration));
        }
    }

    update(dt, target, arena, blockers, spawnEffect) {
        this.animationTime += dt;
        this.attackAnimationTimer = Math.max(0, this.attackAnimationTimer - dt);
        this.isMoving = false;
        if (!this.isAlive) return;

        this.attackTimer = Math.max(0, this.attackTimer - dt);
        this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
        this.updateDamageNumbers(dt);
        const stunned = this.stunTimer > 0;
        const frozen = this.freezeTimer > 0;
        const speed = this.slowTimer > 0 ? this.speed * this.slowFactor : this.speed;
        if (this.burnTimer > 0) this.takeDamage(this.burnDamage * Math.min(dt, this.burnTimer), 'burn');
        if (this.poisonTimer > 0) this.takeDamage(this.poisonDamage * Math.min(dt, this.poisonTimer), 'poison');
        this.burnTimer = Math.max(0, this.burnTimer - dt);
        this.poisonTimer = Math.max(0, this.poisonTimer - dt);
        this.slowTimer = Math.max(0, this.slowTimer - dt);
        this.freezeTimer = Math.max(0, this.freezeTimer - dt);
        this.stunTimer = Math.max(0, this.stunTimer - dt);
        if (!this.isAlive) return;
        const knockbackTime = Math.min(dt, this.knockbackTimer);
        if (!frozen && knockbackTime > 0) {
            moveWithCollision(
                this,
                this.knockbackX * knockbackTime,
                this.knockbackY * knockbackTime,
                blockers,
            );
            arena.clamp(this);
        }
        this.knockbackTimer = Math.max(0, this.knockbackTimer - dt);
        if (stunned || frozen || !this.isAlive) return;

        const speedMultiplier = this.updateBossPattern(dt, target);
        const dx = (target.x + target.width / 2) - (this.x + this.width / 2);
        const dy = (target.y + target.height / 2) - (this.y + this.height / 2);
        const distance = Math.hypot(dx, dy);
        if (distance > 0) {
            this.facingX = dx / distance;
            this.facingY = dy / distance;
        }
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
            this.isMoving = true;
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
                    owner: this,
                }));
                this.beginAttackAnimation('ranged', 0.24);
                this.attackTimer = this.attackCooldown;
            }
            return;
        }

        // Only attack when the player can be hit, so the attack isn't wasted during invulnerability.
        const chargeBonus = this.boss?.attackPattern.type === 'charge' && this.patternPhase === 'active'
            ? this.boss.attackPattern.rangeBonus
            : 0;
        if (this.attackTimer <= 0 && target.canBeHit() && intersects(inflate(this, this.attackRange + chargeBonus), target)) {
            this.beginAttackAnimation('melee', 0.24);
            target.takeDamage(this.damage, 'melee', this);
            this.attackTimer = this.attackCooldown;
        }
    }

    beginAttackAnimation(type, duration) {
        this.attackAnimationType = type;
        this.attackAnimationDuration = duration;
        this.attackAnimationTimer = duration;
    }

    resistedDuration(effect, duration) {
        const resistance = Math.min(1, Math.max(0, this.statusResistance[effect] ?? 0));
        return duration * (1 - resistance);
    }

    addDamageNumber(amount, type) {
        const isDamageOverTime = type === 'burn' || type === 'poison';
        const recentNumber = isDamageOverTime
            ? [...this.damageNumbers].reverse().find((number) => number.type === type
                && number.age <= DOT_NUMBER_MERGE_WINDOW)
            : null;
        if (recentNumber) {
            recentNumber.amount += amount;
            return;
        }

        const healthBarOffset = this.boss ? HEALTH_BAR_OFFSET + 4 : HEALTH_BAR_OFFSET;
        this.damageNumbers.push({
            amount,
            type,
            age: 0,
            x: this.x + this.width / 2,
            y: this.y - healthBarOffset - 6,
        });
        if (this.damageNumbers.length > MAX_DAMAGE_NUMBERS) this.damageNumbers.shift();
    }

    updateDamageNumbers(dt) {
        for (const number of this.damageNumbers) {
            number.age += dt;
            number.y -= 14 * dt;
        }
        this.damageNumbers = this.damageNumbers.filter((number) => number.age < DAMAGE_NUMBER_DURATION);
    }

    applyKnockback(source, multiplier = 1) {
        const centerX = this.x + this.width / 2;
        const centerY = this.y + this.height / 2;
        const dx = source ? centerX - source.x : 0;
        const dy = source ? centerY - source.y : -1;
        const length = Math.hypot(dx, dy) || 1;
        const strength = KNOCKBACK_SPEED * this.knockbackMultiplier * multiplier;
        this.knockbackX = (dx / length) * strength;
        this.knockbackY = (dy / length) * strength;
        this.knockbackTimer = KNOCKBACK_DURATION;
    }

    beginDeath() {
        if (this.isDying) return;
        this.isDying = true;
        this.deathTimer = 0;
        this.attackTimer = 0;
        this.burnTimer = 0;
        this.poisonTimer = 0;
        this.slowTimer = 0;
        this.freezeTimer = 0;
        this.stunTimer = 0;
        this.knockbackTimer = 0;
    }

    updateDeath(dt) {
        this.deathTimer = Math.min(this.deathDuration, this.deathTimer + dt);
        this.updateDamageNumbers(dt);
        return this.deathTimer >= this.deathDuration;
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
                    this.beginAttackAnimation('pulse', 0.32);
                    target.takeDamage(this.damage * pattern.damageMultiplier, 'area', this);
                }
                this.patternPhase = 'cooldown';
                this.patternTimer = pattern.cooldown;
            } else {
                this.patternPhase = 'active';
                this.patternTimer = pattern.duration;
                this.beginAttackAnimation(pattern.type, pattern.duration);
            }
        } else {
            this.patternPhase = 'cooldown';
            this.patternTimer = pattern.cooldown;
        }

        return this.patternPhase === 'active' ? pattern.speedMultiplier : 1;
    }

    render(ctx) {
        if (this.isDying) {
            this.renderDeath(ctx);
            this.renderDamageNumbers(ctx);
            return;
        }
        const animationRate = this.archetype === 'runner' ? 17
            : this.archetype === 'tank' ? 5
                : this.boss ? 7 : 11;
        const phase = this.animationTime * animationRate;
        const bob = Math.round(Math.sin(phase) * (this.isMoving ? 1.25 : 0.35));
        const hitStrength = this.hitFlashTimer / HIT_FLASH_DURATION;
        const attackStrength = this.attackAnimationTimer > 0
            ? Math.sin((1 - this.attackAnimationTimer / this.attackAnimationDuration) * Math.PI)
            : 0;
        const x = Math.round(this.x + (this.isMoving ? Math.sin(phase) * 0.6 : 0) + this.knockbackX / KNOCKBACK_SPEED * hitStrength * 1.5
            + this.facingX * attackStrength * (this.archetype === 'tank' ? 1 : 2));
        const y = Math.round(this.y + bob + this.knockbackY / KNOCKBACK_SPEED * hitStrength * 1.5
            - attackStrength * (this.attackAnimationType === 'ranged' ? 0 : 1));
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
        } else if (this.archetype === 'runner') {
            const slide = Math.round(progress * 10);
            ctx.fillStyle = this.color;
            ctx.fillRect(this.x + slide, this.y + Math.floor(this.height * 0.65), Math.max(1, this.width - slide), 3);
            ctx.fillStyle = this.accentColor ?? '#ffffff';
            ctx.fillRect(this.x + slide - 3, this.y + this.height - 2, 3, 2);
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

        if (this.isMoving) {
            const step = Math.floor(phase / Math.PI) % 2;
            ctx.fillStyle = '#1b1118';
            ctx.fillRect(x + 2 + step * 2, y + this.height, 3, 2);
            ctx.fillRect(x + this.width - 5 - step * 2, y + this.height, 3, 2);
        }
        if (this.attackAnimationTimer > 0) {
            const centerX = x + this.width / 2;
            const centerY = y + this.height / 2;
            ctx.save();
            ctx.globalAlpha = Math.max(0.2, attackStrength);
            if (this.attackAnimationType === 'ranged') {
                ctx.fillStyle = '#ffe082';
                ctx.fillRect(Math.round(centerX + this.facingX * 5), Math.round(centerY + this.facingY * 5), 3, 2);
                ctx.fillStyle = '#ffffff';
                ctx.fillRect(Math.round(centerX + this.facingX * 8), Math.round(centerY + this.facingY * 8), 2, 2);
            } else if (this.attackAnimationType === 'pulse') {
                ctx.fillStyle = this.accentColor ?? '#fff59d';
                for (const direction of [-1, 1]) {
                    const radius = Math.round(this.width / 2 + attackStrength * 8);
                    ctx.fillRect(Math.round(centerX + direction * radius) - 1, Math.round(centerY) - 1, 3, 3);
                    ctx.fillRect(Math.round(centerX) - 1, Math.round(centerY + direction * radius) - 1, 3, 3);
                }
            } else {
                const accent = this.accentColor ?? '#fff59d';
                const size = this.archetype === 'tank' || this.boss ? 3 : 2;
                ctx.fillStyle = accent;
                for (let index = 1; index <= 3; index++) {
                    const distance = index * (3 + attackStrength * 2);
                    const slashOffset = index - 2;
                    ctx.fillRect(
                        Math.round(centerX + this.facingX * distance - this.facingY * slashOffset * 2),
                        Math.round(centerY + this.facingY * distance + this.facingX * slashOffset * 2),
                        size,
                        size,
                    );
                }
            }
            ctx.restore();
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
        if (this.poisonTimer > 0) {
            const bubble = Math.floor(this.poisonTimer * 8) % 3;
            ctx.fillStyle = '#a5d6a7';
            ctx.fillRect(x + 2 + bubble, y - 3 - bubble, 2, 2);
            ctx.fillRect(x + this.width - 4 - bubble, y - 5 + bubble, 2, 2);
        }
        if (this.freezeTimer > 0) {
            ctx.fillStyle = '#b3e5fc';
            ctx.fillRect(x + Math.floor(this.width / 2) - 1, y - 6, 2, 6);
            ctx.fillRect(x + Math.floor(this.width / 2) - 3, y - 4, 6, 2);
            ctx.fillRect(x + Math.floor(this.width / 2) - 2, y - 6, 1, 2);
            ctx.fillRect(x + Math.floor(this.width / 2) + 1, y - 2, 1, 2);
        }
        if (this.stunTimer > 0) {
            ctx.fillStyle = '#fff59d';
            for (const offset of [-5, 0, 5]) {
                ctx.fillRect(x + Math.floor(this.width / 2) + offset - 1, y - HEALTH_BAR_OFFSET - 4, 2, 2);
            }
        }
        if (this.hitFlashTimer > 0) {
            const opacity = (this.hitFlashTimer / HIT_FLASH_DURATION) * 0.75;
            ctx.fillStyle = `rgba(255, 255, 255, ${opacity})`;
            ctx.fillRect(x, y, this.width, this.height);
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
        this.renderDamageNumbers(ctx);
    }

    renderDamageNumbers(ctx) {
        ctx.save();
        for (const number of this.damageNumbers) {
            const progress = number.age / DAMAGE_NUMBER_DURATION;
            const opacity = Math.max(0, 1 - progress);
            const amount = Number(number.amount.toFixed(2)).toString();
            const text = number.type === 'critical' ? `${amount}!` : amount;
            ctx.globalAlpha = opacity;
            ctx.font = number.type === 'critical' ? 'bold 9px monospace' : 'bold 7px monospace';
            ctx.textAlign = 'center';
            ctx.lineWidth = 2;
            ctx.strokeStyle = '#101820';
            ctx.strokeText(text, number.x, number.y);
            ctx.fillStyle = DAMAGE_NUMBER_COLORS[number.type] ?? DAMAGE_NUMBER_COLORS.normal;
            ctx.fillText(text, number.x, number.y);
        }
        ctx.restore();
    }

    renderDeath(ctx) {
        const progress = Math.min(1, this.deathTimer / this.deathDuration);
        const centerX = this.x + this.width / 2;
        const centerY = this.y + this.height / 2;
        ctx.save();
        ctx.globalAlpha = 1 - progress;

        if (this.boss) {
            ctx.strokeStyle = this.accentColor ?? '#fff59d';
            ctx.lineWidth = 3;
            ctx.beginPath();
            ctx.arc(centerX, centerY, this.width / 2 + progress * 28, 0, Math.PI * 2);
            ctx.stroke();
            ctx.fillStyle = this.color;
            const size = Math.max(1, Math.round(this.width * (1 - progress)));
            ctx.fillRect(centerX - size / 2, centerY - size / 2, size, size);
            ctx.fillStyle = this.accentColor ?? '#ffffff';
            for (const direction of [-1, 1]) {
                const offset = Math.round(progress * 22) * direction;
                ctx.fillRect(centerX + offset - 2, centerY - offset - 2, 4, 4);
            }
        } else if (this.archetype === 'tank') {
            const spread = Math.round(progress * 12);
            const halfWidth = Math.max(2, Math.floor(this.width / 2 - 2));
            const halfHeight = Math.max(2, Math.floor(this.height / 2 - 2));
            ctx.fillStyle = this.color;
            ctx.fillRect(this.x - spread, this.y - spread, halfWidth, halfHeight);
            ctx.fillRect(centerX + spread, this.y - spread, halfWidth, halfHeight);
            ctx.fillRect(this.x - spread, centerY + spread, halfWidth, halfHeight);
            ctx.fillRect(centerX + spread, centerY + spread, halfWidth, halfHeight);
        } else if (this.archetype === 'ranger') {
            const spread = Math.round(progress * 9);
            ctx.fillStyle = this.color;
            for (const direction of [-1, 1]) {
                ctx.fillRect(centerX + direction * spread - 2, centerY - spread, 3, 3);
                ctx.fillRect(centerX + direction * spread - 2, centerY + spread, 3, 3);
            }
        } else {
            const height = Math.max(1, Math.round(this.height * (1 - progress)));
            const width = Math.max(1, Math.round(this.width * (1 - progress)));
            ctx.fillStyle = this.color;
            ctx.fillRect(centerX - width / 2, centerY - height / 2, width, height);
        }
        ctx.restore();
    }
}
