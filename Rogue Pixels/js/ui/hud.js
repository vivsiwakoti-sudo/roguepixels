export class Hud {
    constructor(root, abilitiesRoot) {
        this.root = root;
        this.abilitiesRoot = abilitiesRoot;
        this.fill = root.querySelector('.hud-bar-fill');
        this.text = root.querySelector('.hud-text');
        this.stageText = root.querySelector('.hud-stage');

        this.weaponName = abilitiesRoot.querySelector('.weapon-name');
        this.abilityBar = abilitiesRoot.querySelector('.ability-bar');
        this.abilityWeapon = null; // weapon whose cells are currently built
        this.cells = [];
    }

    show() {
        this.root.hidden = false;
        this.abilitiesRoot.hidden = false;
    }

    hide() {
        this.root.hidden = true;
        this.abilitiesRoot.hidden = true;
    }

    setStage(stage) {
        this.stageText.textContent = `Stage ${stage}`;
    }

    update(player, weapon) {
        const ratio = Math.max(0, player.health / player.maxHealth);
        this.fill.style.width = `${ratio * 100}%`;
        // Round up so fractional damage never displays as 0 while the player is still alive.
        this.text.textContent = `${Math.ceil(player.health)} / ${player.maxHealth}`;

        this.updateAbilities(weapon);
    }

    updateAbilities(weapon) {
        if (weapon !== this.abilityWeapon) this.buildAbilities(weapon);

        weapon.slots.forEach((slot, index) => {
            const cell = this.cells[index];
            const { cooldown } = slot.attack;
            const ratio = cooldown > 0 ? slot.cooldownRemaining / cooldown : 0;
            cell.overlay.style.height = `${ratio * 100}%`;
            cell.timer.textContent = slot.cooldownRemaining > 0 ? slot.cooldownRemaining.toFixed(1) : '';
        });
    }

    // Built with createElement and textContent only, so config strings are never parsed as HTML.
    buildAbilities(weapon) {
        this.abilityWeapon = weapon;
        this.weaponName.textContent = weapon.name;
        this.abilityBar.replaceChildren();
        this.cells = weapon.slots.map((slot) => {
            const cell = document.createElement('div');
            cell.className = 'ability';

            // The overlay is appended first so it paints behind the text.
            const overlay = document.createElement('div');
            overlay.className = 'ability-cooldown';
            const key = this.makeText('ability-key', slot.label);
            const name = this.makeText('ability-name', slot.attack.name);
            const timer = this.makeText('ability-timer', '');
            cell.append(overlay, key, name, timer);

            this.abilityBar.append(cell);
            return { overlay, timer };
        });
    }

    makeText(className, text) {
        const element = document.createElement('div');
        element.className = className;
        element.textContent = text;
        return element;
    }
}
