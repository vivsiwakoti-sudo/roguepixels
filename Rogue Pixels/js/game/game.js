import { Camera } from '../engine/camera.js';
import { createStage } from './stage.js';
import { Player } from './player.js';
import { normalize } from './weapons/geometry.js';
import { BEHAVIORS } from './weapons/behaviors.js';
import { Weapon } from './weapons/weapon.js';
import { computeModifiers, pickUpgradeChoices } from './upgrades/upgrades.js';

const LOW_HEALTH_THRESHOLD = 0.25;

export class Game {
    constructor({ config, loadout, display, input, hud, upgradeScreen, audio = null, statistics = null, worldId = 1 }) {
        this.config = config;
        this.world = config.worlds.find((world) => world.id === worldId);
        if (!this.world) throw new Error(`Unknown world "${worldId}"`);
        this.loadout = loadout;
        this.display = display;
        this.input = input;
        this.hud = hud;
        this.upgradeScreen = upgradeScreen;
        this.audio = audio;
        this.statistics = statistics;

        this.camera = new Camera();
        // Position is set by loadStage. Upgrades are applied from loadout values, so they never compound.
        this.player = new Player({ ...loadout.player, x: 0, y: 0 });
        this.player.onDamage = ({ kind, damageReceived }) => {
            this.audio?.playPlayerHit(kind);
            this.statistics?.recordDamageReceived(damageReceived);
        };
        this.weapon = new Weapon(loadout.weapon, config.controls.weaponSlots, audio, loadout.playstyle.name);
        this.statistics?.startRun({
            weapon: loadout.weapon.name,
            playstyle: loadout.playstyle.name,
            worldId: this.world.id,
            worldName: this.world.name,
        });

        this.ownedUpgrades = []; // ids, in pick order. Lives as long as this Game, so it resets on death and new runs.
        this.isChoosingUpgrade = false;
        this.isGameOver = false;
        this.isPaused = false;
        this.isWorldComplete = false;
        this.transitionTimer = 0;
        this.pendingStage = null;
        this.visualTime = 0;
        this.screenShakeTimer = 0;
        this.screenShakeDuration = 0;
        this.screenShakeIntensity = 0;

        this.loadStage(0);
        this.openUpgradeOffers(config.upgradeSchedule.startingUpgrades, () => this.beginStageTransition(1));
    }

    loadStage(stage) {
        for (const trap of this.player.activeTraps ?? []) trap.expire();
        const { arena, enemies } = createStage(this.config, this.world, stage);
        this.stage = stage;
        this.arena = arena;
        this.enemies = enemies;
        for (const enemy of enemies) {
            enemy.onDamage = ({ type, damageDealt }) => {
                this.statistics?.recordDamageDealt(damageDealt);
                if (type === 'critical') this.audio?.playCriticalHit();
                else if (type !== 'burn' && type !== 'poison') this.audio?.playEnemyHit(enemy.typeId);
            };
        }
        this.dyingEnemies = [];
        this.effects = []; // live attacks: slashes, projectiles, explosions, etc.

        this.player.x = (arena.width - this.player.width) / 2;
        this.player.y = (arena.height - this.player.height) / 2;
        this.camera.follow(this.player, this.display.width, this.display.height, this.arena);
        this.hud.setStage(this.world.name, stage);
        this.hud.setRemainingEnemies(enemies.length);
        if (stage > 0) this.statistics?.recordStage(stage, this.world.id, this.world.name);
    }

    completeStage() {
        if (this.stage >= this.world.stageCount) {
            this.isWorldComplete = true;
            return;
        }
        const next = this.stage + 1;
        if (!this.config.upgradeSchedule.afterStages.includes(this.stage)) {
            this.beginStageTransition(next);
            return;
        }
        this.openUpgradeOffers(1, () => this.beginStageTransition(next));
    }

    beginStageTransition(stage) {
        this.pendingStage = stage;
        this.transitionTimer = this.config.stages.transitionDuration;
        if (this.transitionTimer <= 0) {
            this.pendingStage = null;
            this.loadStage(stage);
        }
    }

    // Shows one upgrade card set per offer, one after another. onDone runs once every offer is resolved or skipped.
    openUpgradeOffers(count, onDone) {
        const choices = count > 0 ? pickUpgradeChoices(this.ownedUpgrades, this.config.upgradeChoices) : [];
        if (choices.length === 0) {
            this.isChoosingUpgrade = false;
            onDone();
            return;
        }

        this.weapon.cancelCharge(); // the overlay swallows the release event, so a charge would never finish
        this.isChoosingUpgrade = true;
        this.upgradeScreen.show(choices, (id) => {
            this.applyUpgrade(id);
            this.openUpgradeOffers(count - 1, onDone);
        });
    }

    applyUpgrade(id) {
        this.ownedUpgrades.push(id);
        const modifiers = computeModifiers(this.ownedUpgrades);
        const base = this.loadout.player;

        this.weapon.applyModifiers(modifiers);
        this.player.setStats({
            maxHealth: base.maxHealth * modifiers.maxHealth,
            speed: base.speed * modifiers.speed,
            resistance: base.resistance * modifiers.resistance,
            invulnerabilityDuration: base.invulnerabilityDuration * modifiers.invulnerability,
        });
    }

    setPaused(paused) {
        if (this.isGameOver) return false;
        this.isPaused = Boolean(paused);
        return this.isPaused;
    }

    update(dt) {
        if (this.isPaused) return;
        this.screenShakeTimer = Math.max(0, this.screenShakeTimer - dt);
        if (!this.isGameOver) this.statistics?.advanceTime(dt);
        this.visualTime += dt;
        this.updateDyingEnemies(dt);
        this.player.updateDeathAnimation(dt);
        if (this.isGameOver || this.transitionTimer > 0 || this.isChoosingUpgrade) {
            this.weapon.updateVisuals(dt);
        }
        if (this.isGameOver) return;

        if (this.transitionTimer > 0) {
            this.transitionTimer = Math.max(0, this.transitionTimer - dt);
            if (this.transitionTimer === 0) {
                const nextStage = this.pendingStage;
                this.pendingStage = null;
                this.loadStage(nextStage);
            }
            this.input.flush();
            return;
        }

        if (this.isChoosingUpgrade) {
            this.upgradeScreen.update(this.input);
            this.input.flush();
            return;
        }

        this.player.update(dt, this.input, this.arena, this.enemies);

        this.weapon.update(dt);
        if (this.player.isAlive) {
            if (this.input.wasPressed(this.config.controls.switchElement.code)) this.weapon.switchElement();
            this.effects.push(...this.weapon.handleInput(this.input, this.attackContext()));
        }
        this.updateEffects(dt);

        this.collectDefeatedEnemies();
        this.hud.setRemainingEnemies(this.enemies.length);

        if (this.player.isAlive) {
            for (const enemy of this.enemies) {
                enemy.update(dt, this.player, this.arena, [this.player], (effect) => this.effects.push(effect));
            }
        }
        this.collectDefeatedEnemies();
        this.hud.setRemainingEnemies(this.enemies.length);

        this.camera.follow(this.player, this.display.width, this.display.height, this.arena);
        this.hud.update(this.player, this.weapon);
        this.input.flush();

        if (this.player.isAlive && this.enemies.length === 0) this.completeStage();
        this.isGameOver = !this.player.isAlive || (this.isWorldComplete && this.dyingEnemies.length === 0);
    }

    collectDefeatedEnemies() {
        const alive = [];
        for (const enemy of this.enemies) {
            if (enemy.isAlive) alive.push(enemy);
            else {
                this.statistics?.recordEnemyDefeated(enemy.boss !== null);
                this.audio?.playEnemyDeath(enemy.typeId, enemy.boss !== null);
                this.dyingEnemies.push(enemy);
            }
        }
        this.enemies = alive;
    }

    updateDyingEnemies(dt) {
        this.dyingEnemies = this.dyingEnemies.filter((enemy) => !enemy.updateDeath(dt));
    }

    // Aim comes from the mouse in world space. Without a mouse yet, attacks use the facing direction.
    attackContext() {
        const center = this.player.center;
        let aimPoint = null;
        if (this.input.mouse.known) {
            const screen = this.display.toLogical(this.input.mouse.clientX, this.input.mouse.clientY);
            aimPoint = { x: screen.x + this.camera.x, y: screen.y + this.camera.y };
        }
        const toAim = aimPoint ? { x: aimPoint.x - center.x, y: aimPoint.y - center.y } : this.player.facing;
        const dir = normalize(toAim) ?? normalize(this.player.facing);
        return {
            player: this.player,
            dir,
            aimPoint,
            onParry: (attack, source) => this.resolveParry(attack, source),
            onShake: (intensity, duration) => this.triggerScreenShake(intensity, duration),
        };
    }

    triggerScreenShake(intensity, duration) {
        this.screenShakeIntensity = Math.max(this.screenShakeIntensity, intensity);
        this.screenShakeDuration = Math.max(this.screenShakeDuration, duration);
        this.screenShakeTimer = Math.max(this.screenShakeTimer, duration);
    }

    resolveParry(attack, source) {
        if (attack.protectOnCounter) this.player.grantInvulnerability(attack.protectOnCounter);
        const origin = this.player.center;
        const sourceCenter = source?.center ?? source;
        const dir = sourceCenter
            ? normalize({ x: sourceCenter.x - origin.x, y: sourceCenter.y - origin.y })
            : null;
        const counterBehavior = attack.counterBehavior ?? 'slash';
        const counterAttack = {
            ...attack,
            behavior: counterBehavior,
            trigger: 'press',
            damage: attack.counterDamage ?? attack.damage,
            range: attack.counterRange ?? attack.range ?? 36,
            radius: attack.counterRadius ?? attack.radius ?? 20,
            arc: attack.counterArc ?? attack.arc ?? 110,
            delay: 0,
            duration: attack.counterDuration ?? 0.18,
        };
        this.effects.push(...BEHAVIORS[counterBehavior](counterAttack, {
            player: this.player,
            dir: dir ?? this.player.facing,
            aimPoint: sourceCenter ?? null,
            playstyle: this.weapon.playstyle,
        }));
        this.weapon.showCounter(dir ?? this.player.facing, counterBehavior);
        this.audio?.playWeapon(this.weapon.name, 'e', 0, 'parryCounter');
    }

    // Effects are swapped into a fresh list so effects spawned during the update run next frame.
    updateEffects(dt) {
        const active = this.effects;
        this.effects = [];
        const world = {
            enemies: this.enemies,
            arena: this.arena,
            player: this.player,
            spawn: (effect) => this.effects.push(effect),
        };
        for (const effect of active) {
            effect.update(dt, world);
            if (!effect.done) this.effects.push(effect);
        }
    }

    render() {
        const { ctx, width, height } = this.display;

        ctx.fillStyle = this.config.backgroundColor;
        ctx.fillRect(0, 0, width, height);

        ctx.save();
        const shake = this.screenShakeDuration > 0
            ? this.screenShakeIntensity * this.screenShakeTimer / this.screenShakeDuration
            : 0;
        const shakeX = shake > 0 ? (Math.random() * 2 - 1) * shake : 0;
        const shakeY = shake > 0 ? (Math.random() * 2 - 1) * shake : 0;
        ctx.translate(-this.camera.x + shakeX, -this.camera.y + shakeY);
        this.arena.render(ctx);
        for (const effect of this.effects) effect.render(ctx);
        for (const enemy of this.enemies) enemy.render(ctx);
        for (const enemy of this.dyingEnemies) enemy.render(ctx);
        const aimDirection = this.attackContext().dir;
        this.player.render(ctx, this.weapon.element.color, {
            ...this.weapon.visualState,
            direction: aimDirection,
            color: this.weapon.element.color,
        });
        ctx.restore();

        if (this.transitionTimer > 0) {
            ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
            ctx.fillRect(0, 0, width, height);
            ctx.fillStyle = '#ffffff';
            ctx.font = 'bold 16px monospace';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(`${this.world.name} - Stage ${this.pendingStage}`, width / 2, height / 2);
        }
        this.renderLowHealthIndicator(ctx, width, height);
    }

    renderLowHealthIndicator(ctx, width, height) {
        if (!this.player.isAlive || this.player.health / this.player.maxHealth > LOW_HEALTH_THRESHOLD) return;

        const pulse = (Math.sin(this.visualTime * Math.PI * 5) + 1) / 2;
        const sweepY = (this.visualTime % 1.4) / 1.4 * height;
        ctx.save();
        ctx.fillStyle = '#b71c1c';
        ctx.globalAlpha = 0.07 + pulse * 0.1;
        ctx.fillRect(0, 0, width, height);

        ctx.globalAlpha = 0.3 + pulse * 0.4;
        const borderSize = 8 + Math.round(pulse * 4);
        ctx.fillRect(0, 0, width, borderSize);
        ctx.fillRect(0, height - borderSize, width, borderSize);
        ctx.fillRect(0, 0, borderSize, height);
        ctx.fillRect(width - borderSize, 0, borderSize, height);

        ctx.globalAlpha = 0.14 + pulse * 0.18;
        ctx.fillRect(0, Math.round(sweepY), width, 2);
        ctx.fillRect(0, Math.round(sweepY) + 3, width, 1);
        ctx.restore();
    }
}

