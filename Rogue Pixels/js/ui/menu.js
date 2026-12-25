// Options are built with createElement and textContent, like the HUD, so config strings are never parsed as HTML.
export class Menu {
    constructor(root, config, onStart, onShowStatistics) {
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
        this.config = config;

        this.addOptions('weapon', config.weapons);
        this.addOptions('playstyle', config.playstyles);
        root.querySelector('#start-run').addEventListener('click', () => this.onStart({ ...this.selection }));
        root.querySelector('#open-character-select').addEventListener('click', () => this.showScreen('selection'));
        root.querySelector('#open-settings').addEventListener('click', () => this.showScreen('settings'));
        root.querySelector('#open-statistics').addEventListener('click', () => {
            this.showScreen('statistics');
            onShowStatistics();
        });
        root.querySelector('#statistics-back').addEventListener('click', () => this.showScreen('home'));
        root.querySelector('#back-to-title').addEventListener('click', () => this.showScreen('home'));
        root.querySelector('#settings-back').addEventListener('click', () => this.showScreen('home'));
        root.querySelector('#settings-save').addEventListener('click', () => this.showScreen('home'));
        root.querySelectorAll('[data-selection-tab]').forEach((tab) => {
            tab.addEventListener('click', () => this.showSelectionPanel(tab.dataset.selectionTab));
        });
        root.querySelectorAll('input[type="range"]').forEach((input) => {
            input.addEventListener('input', () => {
                input.nextElementSibling.value = `${input.value}%`;
                input.nextElementSibling.textContent = `${input.value}%`;
            });
        });
        this.updatePreview();
    }

    addOptions(group, definitions) {
        for (const [id, definition] of Object.entries(definitions)) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = `menu-option ${group === 'playstyle' ? 'character-option' : 'weapon-option'}`;
            button.setAttribute('aria-pressed', 'false');
            if (group === 'playstyle') {
                const portrait = document.createElement('span');
                portrait.className = 'character-portrait';
                portrait.setAttribute('aria-hidden', 'true');
                portrait.style.setProperty('--character-color', definition.appearance?.body ?? '#a5eaff');
                const sprite = document.createElement('span');
                sprite.className = 'character-sprite';
                portrait.append(sprite);

                const name = document.createElement('span');
                name.className = 'character-name';
                name.textContent = definition.name;
                const type = document.createElement('span');
                type.className = 'character-type';
                type.textContent = 'FIGHTER';
                button.append(portrait, name, type);
            } else {
                const icon = document.createElement('span');
                icon.className = 'weapon-icon';
                icon.setAttribute('aria-hidden', 'true');
                icon.textContent = definition.name.slice(0, 1);
                const name = document.createElement('span');
                name.className = 'weapon-name-label';
                name.textContent = definition.name;
                button.append(icon, name);
            }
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
        this.updatePreview();
    }

    updatePreview() {
        const playstyle = this.config.playstyles[this.selection.playstyle];
        const weapon = this.config.weapons[this.selection.weapon];
        const portrait = this.root.querySelector('.preview-sprite');
        portrait.style.setProperty('--character-color', playstyle.appearance?.body ?? '#a5eaff');
        this.root.querySelector('#selected-character-name').textContent = playstyle.name;
        this.root.querySelector('#selected-weapon-name').textContent = weapon.name;

        const stats = this.root.querySelector('#character-stats');
        stats.replaceChildren();
        for (const [key, label] of [['maxHealth', 'HP'], ['speed', 'SPD'], ['attackDamage', 'DMG']]) {
            const value = Math.round((playstyle.stats?.[key] ?? 1) * 100);
            const stat = document.createElement('span');
            stat.className = 'stat-chip';
            stat.textContent = `${label} ${value}%`;
            stats.append(stat);
        }
    }

    showScreen(name) {
        this.root.querySelectorAll('[data-menu-screen]').forEach((screen) => {
            screen.hidden = screen.dataset.menuScreen !== name;
        });
    }

    showSelectionPanel(name) {
        this.root.querySelectorAll('[data-selection-tab]').forEach((tab) => {
            const selected = tab.dataset.selectionTab === name;
            tab.classList.toggle('active', selected);
            tab.setAttribute('aria-selected', String(selected));
        });
        this.root.querySelectorAll('[data-selection-panel]').forEach((panel) => {
            panel.hidden = panel.dataset.selectionPanel !== name;
        });
    }

    show() {
        this.root.hidden = false;
        this.showScreen('home');
    }

    hide() {
        this.root.hidden = true;
    }
}
