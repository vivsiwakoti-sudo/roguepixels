import { intersects } from '../engine/collision.js';

const PROJECTILE_SIZE = 4;
const MAX_STEP = 2;

export class EnemyProjectile {
    constructor({ x, y, direction, speed, damage, color, owner }) {
        this.x = x;
        this.y = y;
        this.direction = direction;
        this.speed = speed;
        this.damage = damage;
        this.color = color;
        this.owner = owner;
        this.done = false;
    }

    update(dt, world) {
        const player = world.player;
        if (!this.owner.isAlive || !player.isAlive) {
            this.done = true;
            return;
        }

        let remaining = this.speed * dt;
        const bounds = world.arena.innerBounds;
        while (remaining > 0 && !this.done) {
            const step = Math.min(remaining, MAX_STEP);
            remaining -= step;
            this.x += this.direction.x * step;
            this.y += this.direction.y * step;

            if (this.x < bounds.left || this.x > bounds.right
                || this.y < bounds.top || this.y > bounds.bottom) {
                this.done = true;
                return;
            }

            const projectileBox = {
                x: this.x - PROJECTILE_SIZE / 2,
                y: this.y - PROJECTILE_SIZE / 2,
                width: PROJECTILE_SIZE,
                height: PROJECTILE_SIZE,
            };
            if (intersects(projectileBox, player)) {
                if (player.canBeHit()) player.takeDamage(this.damage, 'ranged', this.owner);
                this.done = true;
            }
        }
    }

    render(ctx) {
        ctx.fillStyle = this.color;
        ctx.fillRect(Math.round(this.x - 2), Math.round(this.y - 2), PROJECTILE_SIZE, PROJECTILE_SIZE);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(this.x - 1), Math.round(this.y - 1), 2, 2);
    }
}
