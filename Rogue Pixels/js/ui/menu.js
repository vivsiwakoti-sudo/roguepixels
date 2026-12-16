// Start screen: choose one weapon and one playstyle, then start a run with that pair.
// Options are built with createElement and textContent, like the HUD, so config strings are never parsed as HTML.
export class Menu {
    constructor(root, config, onStart) {
        this.root = root;
        this.onStart = onStart;
        this.groups = {
            weapon: root.querySelector('[data-group="weapon"]'),
            playstyle: root.querySelector('[data-group="playstyle"]'),
        };
        this.buttons = { weapon: new Map(), playstyle: new Map() };
        this.selection = {
            weapon: Object.keys(config.weapons)[0],
            playstyle: Object.keys(config.playstyles)[0],
        };

        this.addOptions('weapon', config.weapons);
        this.addOptions('playstyle', config.playstyles);
        root.querySelector('#start-run').addEventListener('click', () => this.onStart({ ...this.selection }));
    }

    addOptions(group, definitions) {
        for (const [id, definition] of Object.entries(definitions)) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'menu-option';
            button.textContent = definition.name;
            button.addEventListener('click', () => this.select(group, id));
            this.groups[group].append(button);
            this.buttons[group].set(id, button);
        }
        this.select(group, this.selection[group]);
    }

    select(group, id) {
        this.selection[group] = id;
        for (const [optionId, button] of this.buttons[group]) {
            const selected = optionId === id;
            button.classList.toggle('selected', selected);
            button.setAttribute('aria-pressed', String(selected));
        }
    }

    show() {
        this.root.hidden = false;
    }

    hide() {
        this.root.hidden = true;
    }
}
