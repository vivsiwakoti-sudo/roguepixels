import { Camera } from '../engine/camera.js';
import { createStage } from './stage.js';
import { Player } from './player.js';
import { normalize } from './weapons/geometry.js';
import { Weapon } from './weapons/weapon.js';
import { computeModifiers, pickUpgradeChoices } from './upgrades/upgrades.js';

export class Game {
    constructor({ config, loadout, display, input, hud, upgradeScreen }) {
        this.config = config;
        this.loadout = loadout;
        this.display = display;
        this.input = input;
        this.hud = hud;
        this.upgradeScreen = upgradeScreen;

        this.camera = new Camera();
        // Position is set by loadStage. Upgrades are applied from loadout values, so they never compound.
        this.player = new Player({ ...loadout.player, x: 0, y: 0 });
        this.weapon = new Weapon(loadout.weapon, config.controls.weaponSlots);

        this.ownedUpgrades = []; // ids, in pick order. Lives as long as this Game, so it resets on death and new runs.
        this.isChoosingUpgrade = false;
        this.isGameOver = false;

        this.loadStage(0);
        this.openUpgradeOffers(config.upgradeSchedule.startingUpgrades, () => {});
    }

    loadStage(stage) {
        const { arena, enemies } = createStage(this.config, stage);
        this.stage = stage;
        this.arena = arena;
        this.enemies = enemies;
        this.effects = []; // live attacks: slashes, projectiles, explosions, etc.

        this.player.x = (arena.width - this.player.width) / 2;
        this.player.y = (arena.height - this.player.height) / 2;
        this.camera.follow(this.player, this.display.width, this.display.height, this.arena);
        this.hud.setStage(stage);
    }

    completeStage() {
        const next = this.stage + 1;
        if (!this.config.upgradeSchedule.afterStages.includes(this.stage)) {
            this.loadStage(next);
            return;
        }
        this.openUpgradeOffers(1, () => this.loadStage(next));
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

    update(dt) {
        if (this.isGameOver) return;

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

        this.enemies = this.enemies.filter((enemy) => enemy.isAlive);

        if (this.player.isAlive) {
            for (const enemy of this.enemies) {
                enemy.update(dt, this.player, this.arena, [this.player]);
            }
        }

        this.camera.follow(this.player, this.display.width, this.display.height, this.arena);
        this.hud.update(this.player, this.weapon);
        this.input.flush();

        if (this.player.isAlive && this.enemies.length === 0) this.completeStage();
        this.isGameOver = !this.player.isAlive;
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
        return { player: this.player, dir, aimPoint };
    }

    // Effects are swapped into a fresh list so effects spawned during the update run next frame.
    updateEffects(dt) {
        const active = this.effects;
        this.effects = [];
        const world = {
            enemies: this.enemies,
            arena: this.arena,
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
        ctx.translate(-this.camera.x, -this.camera.y);
        this.arena.render(ctx);
        for (const effect of this.effects) effect.render(ctx);
        for (const enemy of this.enemies) enemy.render(ctx);
        this.player.render(ctx, this.weapon.element.color);
        ctx.restore();
    }
}

