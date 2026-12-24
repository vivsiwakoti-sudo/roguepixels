// Pixel-art overlay that offers a few upgrades. Pick a card with 1-4 (or the numpad) or by clicking it.
// Cards are built with createElement and textContent, like the menu and HUD.
export class UpgradeScreen {
    constructor(root, audio = null) {
        this.root = root;
        this.audio = audio;
        this.cardsRoot = root.querySelector('.upgrade-cards');
        this.choices = [];
        this.onPick = null;
    }

    get isOpen() {
        return this.onPick !== null;
    }

    // onPick receives the id of the chosen upgrade. The screen closes before onPick runs.
    show(choices, onPick) {
        this.choices = choices;
        this.onPick = onPick;
        this.cardsRoot.replaceChildren(...choices.map((choice, index) => this.buildCard(choice, index)));
        this.root.hidden = false;
    }

    hide() {
        this.choices = [];
        this.onPick = null;
        this.cardsRoot.replaceChildren();
        this.root.hidden = true;
    }

    // Called every frame while the screen is open.
    update(input) {
        for (let index = 0; index < this.choices.length; index++) {
            if (input.wasPressed(`Digit${index + 1}`) || input.wasPressed(`Numpad${index + 1}`)) {
                this.pick(index);
                return;
            }
        }
    }

    pick(index) {
        const choice = this.choices[index];
        if (!choice) return; // a click can arrive after the screen has already closed
        this.audio?.playUpgradeSelect();
        const onPick = this.onPick;
        this.hide();
        onPick(choice.id);
    }

    buildCard(choice, index) {
        const card = document.createElement('button');
        card.type = 'button';
        card.className = 'upgrade-card';
        card.addEventListener('click', () => this.pick(index));

        card.append(
            this.makeText('upgrade-key', String(index + 1)),
            this.makeText('upgrade-category', choice.category),
            this.makeText('upgrade-name', choice.name),
            this.makeText('upgrade-description', choice.description),
        );
        return card;
    }

    makeText(className, text) {
        const element = document.createElement('div');
        element.className = className;
        element.textContent = text;
        return element;
    }
}
