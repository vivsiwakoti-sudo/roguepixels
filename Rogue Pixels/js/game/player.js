import { moveWithCollision } from '../engine/collision.js';
import { renderWeapon } from './weapons/weaponVisuals.js';

const BLINK_INTERVAL = 0.1; // seconds per on/off blink while invulnerable

function normalize(vector) {
    const length = Math.hypot(vector.x, vector.y) || 1;
    return { x: vector.x / length, y: vector.y / length };
}

function drawPixelLimb(ctx, start, end, color) {
    const length = Math.hypot(end.x - start.x, end.y - start.y);
    const steps = Math.max(1, Math.ceil(length / 1.5));
    ctx.fillStyle = '#102335';
    for (let index = 0; index <= steps; index++) {
        const amount = index / steps;
        const x = Math.round(start.x + (end.x - start.x) * amount);
        const y = Math.round(start.y + (end.y - start.y) * amount);
        ctx.fillRect(x - 1, y - 1, 3, 3);
    }
    ctx.fillStyle = color;
    for (let index = 0; index <= steps; index++) {
        const amount = index / steps;
        const x = Math.round(start.x + (end.x - start.x) * amount);
        const y = Math.round(start.y + (end.y - start.y) * amount);
        ctx.fillRect(x - 1, y - 1, 2, 2);
    }
}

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
        this.parryTimer = 0;
        this.parryCallback = null;
        this.movementLockTimer = 0; // set by moves like the dash that take over movement
        this.animationTime = 0;
        this.isMoving = false;
        this.movementBlend = 0;
        this.gaitPhase = 0;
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
        if (!this.isAlive) return;
        if (this.parryTimer > 0) {
            this.parryTimer = 0;
            const parryCallback = this.parryCallback;
            this.parryCallback = null;
            parryCallback?.(source);
            return;
        }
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

    startParry(duration, callback) {
        this.parryTimer = Math.max(this.parryTimer, duration);
        this.parryCallback = callback;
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
        this.parryTimer = Math.max(0, this.parryTimer - dt);
        if (this.parryTimer === 0) this.parryCallback = null;
        this.movementLockTimer = Math.max(0, this.movementLockTimer - dt);
        this.hitAnimationTimer = Math.max(0, this.hitAnimationTimer - dt);
        this.isMoving = false;

        if (!this.isAlive || this.movementLockTimer > 0) {
            this.movementBlend += (0 - this.movementBlend) * (1 - Math.exp(-dt * 9));
            return;
        }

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

        const previousX = this.x;
        const previousY = this.y;
        moveWithCollision(this, dx * this.speed * dt, dy * this.speed * dt, blockers);
        arena.clamp(this);
        const movedX = this.x - previousX;
        const movedY = this.y - previousY;
        const distance = Math.hypot(movedX, movedY);
        this.isMoving = distance > 0.01;
        if (this.isMoving) {
            this.facing = { x: movedX / distance, y: movedY / distance };
            this.gaitPhase += distance * (Math.PI * 2 / 36);
        }
        const targetBlend = this.isMoving ? 1 : 0;
        this.movementBlend += (targetBlend - this.movementBlend) * (1 - Math.exp(-dt * 9));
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
        const movementBlend = this.movementBlend;
        const faceDirection = normalize(this.isMoving
            ? this.facing
            : weaponVisual?.direction ?? this.facing);
        const weaponDirection = normalize(attack?.direction ?? weaponVisual?.direction ?? faceDirection);
        const perpendicular = { x: -weaponDirection.y, y: weaponDirection.x };
        const idleBob = Math.sin(this.animationTime * 2.4) * 0.55 * (1 - movementBlend);
        const walkingBob = (0.5 - Math.cos(this.gaitPhase * 2)) * movementBlend;
        let offsetX = Math.round(Math.sin(this.gaitPhase) * movementBlend * 0.35);
        let offsetY = Math.round(idleBob + walkingBob);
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
            const weaponWeight = weaponVisual.name === 'Warhammer' ? 1.5 : 1;
            offsetX += Math.round(weaponDirection.x * attackPulse * stylePower * weaponWeight);
            offsetY += Math.round(weaponDirection.y * attackPulse * stylePower * weaponWeight);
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
        const renderCenter = {
            x: this.center.x + offsetX,
            y: this.center.y + offsetY,
        };
        const armSwing = Math.sin(this.gaitPhase) * movementBlend;
        const heavyAttack = attack && ['m2', 'f'].includes(attack.slot);
        const handReach = attack
            ? attackPulse * (heavyAttack ? -1.5 : 1.5)
            : 0;
        const mainHand = {
            x: renderCenter.x + weaponDirection.x * (5 + handReach) + perpendicular.x * (2.5 + armSwing * 0.65),
            y: renderCenter.y + weaponDirection.y * (5 + handReach) + perpendicular.y * (2.5 + armSwing * 0.65),
        };
        const supportHand = {
            x: mainHand.x - weaponDirection.x * 5 - perpendicular.x * 1.5,
            y: mainHand.y - weaponDirection.y * 5 - perpendicular.y * 1.5,
        };
        const daggerHands = [
            {
                x: renderCenter.x + weaponDirection.x * 4 + perpendicular.x * 4,
                y: renderCenter.y + weaponDirection.y * 4 + perpendicular.y * 4,
            },
            {
                x: renderCenter.x + weaponDirection.x * 4 - perpendicular.x * 4,
                y: renderCenter.y + weaponDirection.y * 4 - perpendicular.y * 4,
            },
        ];
        const visualState = weaponVisual
            ? {
                ...weaponVisual,
                playerOffset: { x: offsetX, y: offsetY },
                animationTime: this.animationTime,
                isMoving: this.isMoving,
                movementBlend,
                gaitPhase: this.gaitPhase,
                bodyDirection: faceDirection,
                handAnchors: { main: mainHand, support: supportHand, daggers: daggerHands },
            }
            : null;
        const drawWeapon = () => renderWeapon(ctx, this, visualState);
        if (blinkHidden) {
            drawWeapon();
            return;
        }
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
        const stride = Math.sin(this.gaitPhase) * movementBlend;
        const lift = Math.max(0, Math.cos(this.gaitPhase)) * movementBlend * 1.5;
        ctx.fillStyle = '#102335';
        ctx.fillRect(Math.round(x + 1 + stride * 2), Math.round(y + this.height - 1 - lift), 5, 4);
        ctx.fillRect(Math.round(x + this.width - 6 - stride * 2), Math.round(y + this.height - 1 + lift), 5, 4);
        ctx.fillStyle = '#0c2437';
        ctx.fillRect(Math.round(x + 2 + stride * 2), Math.round(y + this.height - 1 - lift), 3, 3);
        ctx.fillRect(Math.round(x + this.width - 5 - stride * 2), Math.round(y + this.height - 1 + lift), 3, 3);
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
        if (!this.isMoving) {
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

        const forward = {
            x: this.center.x + faceDirection.x * 2,
            y: this.center.y + faceDirection.y * 2,
        };
        const bodyPerpendicular = { x: -faceDirection.y, y: faceDirection.x };
        const mainShoulder = {
            x: this.center.x + faceDirection.x * 1.5 + bodyPerpendicular.x * 3.5,
            y: this.center.y + faceDirection.y * 1.5 + bodyPerpendicular.y * 3.5,
        };
        const supportShoulder = {
            x: this.center.x + faceDirection.x * 1.5 - bodyPerpendicular.x * 3.5,
            y: this.center.y + faceDirection.y * 1.5 - bodyPerpendicular.y * 3.5,
        };
        const bodyHand = (hand) => ({ x: hand.x - offsetX, y: hand.y - offsetY });
        const weaponName = visualState?.name;
        if (weaponName === 'Dual Daggers') {
            drawPixelLimb(ctx, mainShoulder, bodyHand(daggerHands[0]), this.appearance.body);
            drawPixelLimb(ctx, supportShoulder, bodyHand(daggerHands[1]), this.appearance.body);
            ctx.fillStyle = '#d6b291';
            for (const hand of daggerHands) {
                const localHand = bodyHand(hand);
                ctx.fillRect(Math.round(localHand.x) - 1, Math.round(localHand.y) - 1, 3, 3);
            }
        } else if (['Bow', 'Warhammer', 'Magic Staff'].includes(weaponName)) {
            drawPixelLimb(ctx, mainShoulder, bodyHand(mainHand), this.appearance.body);
            drawPixelLimb(ctx, supportShoulder, bodyHand(supportHand), this.appearance.body);
            ctx.fillStyle = '#d6b291';
            const localMainHand = bodyHand(mainHand);
            const localSupportHand = bodyHand(supportHand);
            ctx.fillRect(Math.round(localMainHand.x) - 1, Math.round(localMainHand.y) - 1, 3, 3);
            ctx.fillRect(Math.round(localSupportHand.x) - 1, Math.round(localSupportHand.y) - 1, 3, 3);
        } else {
            const freeHand = {
                x: this.center.x - faceDirection.x * 1.5 + bodyPerpendicular.x * (3.5 + armSwing * 2),
                y: this.center.y - faceDirection.y * 1.5 + bodyPerpendicular.y * (3.5 + armSwing * 2),
            };
            drawPixelLimb(ctx, mainShoulder, bodyHand(mainHand), this.appearance.body);
            drawPixelLimb(ctx, supportShoulder, freeHand, this.appearance.body);
            ctx.fillStyle = '#d6b291';
            const localMainHand = bodyHand(mainHand);
            ctx.fillRect(Math.round(localMainHand.x) - 1, Math.round(localMainHand.y) - 1, 3, 3);
            ctx.fillRect(Math.round(freeHand.x) - 1, Math.round(freeHand.y) - 1, 3, 3);
        }

        const eyeX = Math.round(forward.x) - 1;
        const eyeY = Math.round(forward.y) - 1;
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
