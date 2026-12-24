import { CONFIG } from './config.js';
import { Display } from './engine/display.js';
import { GameLoop } from './engine/gameLoop.js';
import { Input } from './engine/input.js';
import { Game } from './game/game.js';
import { resolveLoadout } from './game/loadout.js';
import { Hud } from './ui/hud.js';
import { Menu } from './ui/menu.js';
import { UpgradeScreen } from './ui/upgradeScreen.js';

const display = new Display(document.getElementById('game-canvas'), CONFIG.pixelScale);
const input = new Input();
const hud = new Hud(
    document.getElementById('hud'),
    document.getElementById('abilities'),
    CONFIG.controls.switchElement.label,
);
const upgradeScreen = new UpgradeScreen(document.getElementById('upgrade-overlay'));
let game = null; // one Game per run; null while the menu is open
let lastRun = null;
let endScreenShown = false;

function startRun({ weapon, playstyle }) {
    lastRun = { weapon, playstyle };
    endScreenShown = false;
    game = new Game({
        config: CONFIG,
        loadout: resolveLoadout(CONFIG, weapon, playstyle),
        display,
        input,
        hud,
        upgradeScreen,
    });
    endScreen.hide();
    menu.hide();
    hud.show();
    // The click that started the run shouldn't also count as an in-game press.
    input.flush();
}

function returnToMenu() {
    game = null;
    endScreenShown = false;
    endScreen.hide();
    upgradeScreen.hide();
    hud.hide();
    menu.show();
}

class EndScreen {
    constructor(root, onRetry, onMenu) {
        this.root = root;
        this.title = root.querySelector('.endscreen-title');
        this.summary = root.querySelector('.endscreen-summary');
        root.querySelector('.endscreen-retry').addEventListener('click', onRetry);
        root.querySelector('.endscreen-menu').addEventListener('click', onMenu);
    }

    show(game) {
        this.title.textContent = game.isWorldComplete ? 'World cleared' : 'Run over';
        this.summary.textContent = game.isWorldComplete
            ? `${game.world.name} complete.`
            : `You reached ${game.world.name}, Stage ${game.stage}.`;
        this.root.hidden = false;
    }

    hide() {
        this.root.hidden = true;
    }
}

const menu = new Menu(document.getElementById('menu'), CONFIG, startRun);
const endScreen = new EndScreen(document.getElementById('endscreen'), () => startRun(lastRun), returnToMenu);

const loop = new GameLoop({
    update: (dt) => {
        // Escape doesn't leave mid-pick, so a run can't be abandoned while its upgrade offer is open.
        if (game && !game.isChoosingUpgrade && input.wasPressed(CONFIG.controls.openMenu)) returnToMenu();

        if (game) {
            game.update(dt);
            if (game.isGameOver && !endScreenShown) {
                endScreen.show(game);
                endScreenShown = true;
            }
        } else {
            // With no run active nothing consumes input, so clear it to keep stale presses out of the next run.
            input.flush();
        }
    },
    render: () => {
        if (game) game.render();
    },
});

loop.start();
