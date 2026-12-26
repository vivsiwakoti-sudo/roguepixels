import { Projectile } from './projectile.js';

export class MagicProjectile extends Projectile {
    constructor(options) {
        super(options);
        this.playstyle = options.playstyle;
    }

    render(ctx) {
        const colors = {
            Berserker: '#ff7043',
            Balanced: '#80deea',
            Mage: '#b388ff',
            Paladin: '#ffd45a',
        };
        const accent = colors[this.playstyle] ?? this.color;
        const angle = Math.atan2(this.dir.y, this.dir.x);
        ctx.save();
        ctx.translate(Math.round(this.x), Math.round(this.y));
        ctx.rotate(angle);
        for (let index = 3; index >= 1; index--) {
            ctx.globalAlpha = 0.15 + (4 - index) * 0.12;
            ctx.fillStyle = accent;
            ctx.fillRect(-index * 3, -index, index * 2 + 2, index * 2 + 2);
        }
        ctx.globalAlpha = 1;
        ctx.fillStyle = accent;
        ctx.fillRect(-3, -4, 8, 8);
        ctx.fillRect(-5, -2, 12, 4);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-1, -2, 4, 4);
        ctx.fillStyle = this.color;
        ctx.fillRect(0, -1, 2, 2);
        if (this.playstyle === 'Mage') {
            ctx.fillStyle = '#f3e5ff';
            ctx.fillRect(-1, -6, 2, 2);
            ctx.fillRect(4, -1, 2, 2);
        } else if (this.playstyle === 'Berserker') {
            ctx.fillStyle = '#ffca28';
            ctx.fillRect(4, -3, 2, 2);
        } else if (this.playstyle === 'Paladin') {
            ctx.fillStyle = '#fff8e1';
            ctx.fillRect(-4, -1, 2, 2);
            ctx.fillRect(4, -1, 2, 2);
        } else {
            ctx.fillStyle = '#ffffff';
            ctx.fillRect(-4, -4, 2, 2);
            ctx.fillRect(4, 2, 2, 2);
        }
        ctx.restore();
    }
}
