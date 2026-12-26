import { resolveLoadout } from '../game/loadout.js';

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
        const loadout = resolveLoadout(this.config, this.selection.weapon, this.selection.playstyle);
        const portrait = this.root.querySelector('.preview-sprite');
        portrait.style.setProperty('--character-color', playstyle.appearance?.body ?? '#a5eaff');
        this.root.querySelector('#selected-character-name').textContent = playstyle.name;
        this.root.querySelector('#selected-weapon-name').textContent = weapon.name;
        this.updateMoveset(loadout.weapon);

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

    updateMoveset(weapon) {
        const preview = this.root.querySelector('#moveset-preview');
        preview.replaceChildren();
        const moveset = weapon.moveset ?? Object.values(weapon.elements)[0].moveset;
        for (const [slot, attack] of Object.entries(moveset)) {
            const row = document.createElement('div');
            row.className = 'moveset-entry';
            const key = document.createElement('span');
            key.className = 'moveset-key';
            key.textContent = this.config.controls.weaponSlots[slot].label;
            const name = document.createElement('strong');
            name.className = 'moveset-name';
            name.textContent = attack.name;
            const cooldown = document.createElement('span');
            cooldown.className = 'moveset-cooldown';
            cooldown.textContent = `CD ${attack.cooldown.toFixed(1)}s`;
            const description = document.createElement('span');
            description.className = 'moveset-description';
            description.textContent = attack.description ?? this.describeAttack(attack);
            row.append(key, name, cooldown, description);
            preview.append(row);
        }
    }

    describeAttack(attack) {
        const descriptions = {
            slash: 'Strike enemies in an aimed arc.',
            daggerCrosscut: 'Slash through nearby enemies with crossing cuts.',
            dashSlash: 'Lunge through the aimed path and strike enemies.',
            daggerStep: 'Dash through enemies and cut along the path.',
            returningBlades: 'Throw both blades outward and catch them on their return.',
            flurry: 'Repeatedly strike enemies in close range.',
            daggerTempest: 'Spin through enemies, then finish with a crossing strike.',
            arrow: 'Fire a straight arrow toward your aim.',
            volley: 'Fire several independent arrows in a spread.',
            chargedArrow: 'Charge and release a powerful piercing arrow.',
            splittingArrow: 'Split an arrow in flight into multiple shots.',
            rapidArrowBurst: 'Fire a rapid series of arrows.',
            trapArrow: 'Plant a trap that triggers when an enemy enters.',
            rain: 'Mark an area and rain arrows into it.',
            swordThrust: 'Thrust through enemies in a narrow line.',
            arcaneThrust: 'Pierce a line of enemies and leave an arcane zone.',
            swordCleave: 'Sweep around yourself to strike nearby enemies.',
            arcaneCleave: 'Cleave nearby enemies and leave a lingering damage zone.',
            parryCounter: 'Parry an incoming hit and answer with a counter-slash.',
            arcaneParry: 'Parry an incoming hit and answer with an arcane burst.',
            recklessCounter: 'Swing a powerful counter without a defensive window.',
            shockwave: 'Send an expanding wave through the aimed area.',
            magicBurst: 'Detonate a magical burst at the aimed location.',
            guard: 'Block incoming damage during a defensive stance.',
        };
        return descriptions[attack.behavior] ?? 'Attack enemies using this weapon move.';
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
