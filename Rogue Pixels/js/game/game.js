import { Camera } from '../engine/camera.js';
import { Arena } from './arena.js';
import { createEnemy } from './enemy.js';
import { Player } from './player.js';
import { normalize } from './weapons/geometry.js';
import { Weapon } from './weapons/weapon.js';

export class Game {
    constructor({ config, loadout, display, input, hud }) {
        this.config = config;
        this.display = display;
        this.input = input;
        this.hud = hud;

        this.arena = new Arena(config.arena);
        this.camera = new Camera();
        this.player = new Player({
            ...loadout.player,
            x: (this.arena.width - loadout.player.width) / 2,
            y: (this.arena.height - loadout.player.height) / 2,
        });
        // Enemies use the base player stats, so playstyles change the player without changing enemy strength.
        this.enemies = config.enemySpawns.map(({ type, x, y }) =>
            createEnemy(config.enemyTypes[type], config.player, x, y));

        this.weapon = new Weapon(loadout.weapon, config.controls.weaponSlots);
        this.effects = []; // live attacks: slashes, projectiles, explosions, etc.
    }

    update(dt) {
        this.player.update(dt, this.input, this.arena, this.enemies);

        this.weapon.update(dt);
        if (this.player.isAlive) {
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
        this.player.render(ctx);
        ctx.restore();
    }
}

