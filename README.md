# Lucky 7 Classroom

Play online: https://lv99slime.github.io/Lucky7/

A private classroom pass-and-play browser game inspired by press-your-luck card play.

This project does not use official Flip 7 artwork, card faces, logos, or branding.

## How To Play

Open `index.html` in a phone, iPad, or desktop browser.

The game supports:

- 3-8 players on one shared device
- Short 100-point games, standard 200-point games, or a custom target
- Classic and With Vengeance modes
- Hit / Stay turns
- Bust detection
- Second Chance
- Freeze
- Flip Three
- + score cards and x2 score card
- Lucky 7 bonus for seven different number cards
- With Vengeance Special Numbers, negative Modifiers, Just One More, Flip Four, Swap, Steal, and Discard
- Round summaries
- Tiebreak rounds
- One-step undo
- Game log
- Teacher controls for ending a round and editing scores
- Local browser save for continuing the last game

## Files

- `index.html` is the entry point.
- `styles.css` contains the phone/iPad layout and card styling.
- `game-core.js` contains the game rules and scoring logic.
- `app.js` connects the rules to the browser UI.
- `tests/game-core.test.js` checks core rules.

## Test

Run:

```powershell
npm.cmd test
```

If PowerShell blocks `npm`, run the test file directly with Node.

## v1.1 and v1.2

- Card transfers settle both hands before scoring. Deferred cards return to the deck through the discard pile, and chained Just One More effects preserve every forced stay.
- Custom targets accept whole numbers from 30 to 999. If browser storage is unavailable, keep the tab open to continue playing. The game warns when progress cannot be saved.
- Tap an avatar in setup to change it. On your turn, see your cards and unique-number progress above Hit and Stay. Tap a displayed card to enlarge it. During an action, the header identifies the player making the choice or revealing a card.
- Open Teacher controls during a turn to edit totals together or confirm ending a round. Undo reverses a batch of score changes in one step.

### Development checks

The browser game still runs directly from the static files. For tests use Node.js 22+.

- Run `npm test` for the core rules and regressions.
- For the browser tests run `npm ci`, `npx playwright install chromium`, then `npm run test:ui`. To use a local Chromium executable instead, set `CHROMIUM_PATH` to its path. The tests load the project files locally and block third-party requests.

## v1.3 classroom options

The top bar works both during setup and mid-game. The browser remembers the three settings separately from the game, so Undo never changes them. Defaults are English, standard layout and manual play.

- **繁體中文 / English** changes the interface, card captions, help, summaries and game log without changing player names. The English strings in existing saves remain readable in either language.
- **Projector / 投影** highlights the acting player and lists every player's public cards, round score and total in seat order. On screens at least 900 CSS pixels wide, controls and the table sit side by side. A star marks a special number. Use the fullscreen button when supported, or mirror the browser window to the classroom display.
- **Quick / 快速** skips Ready and automatically advances reveals after 1.8 seconds for ordinary draws or 2.8 seconds for busts and other transitions. Use Continue now to advance sooner. Opening a dialog or hiding the tab pauses automatic reveals. The timer restarts on return. Choosing a target, picking a card, hitting, staying and starting another round still require a person.

To use the downloaded build, extract the ZIP and open `index.html` with the included JavaScript, CSS and `assets` folder in place. Local-file storage support depends on the browser.

## v1.4 and v1.5 classroom features

- On the target score screen, set a decision timer of 5, 10, 15 or 30 seconds. The default is unlimited. With **Reminder only** the player keeps control after expiry. **Auto Stay** banks the hand on expiry, or draws once when The Zero prevents staying. Only Hit/Stay decisions are timed. Dialogs and hidden tabs pause the clock. Quick mode and the decision timer operate independently.
- Sound starts off. Use the speaker button to toggle sound and the setup slider to set volume. The browser synthesizes short cues locally using Web Audio. Keep `audio.js` next to `app.js` when distributing the game.
- After the game, open **Stats & awards** for totals, cards drawn, busts, Lucky 7 bonuses and best round. Card counts include forced draws but exclude opening cards. The voluntary Hit award excludes forced draws. Streaks count consecutive participating rounds with positive scores. Teacher edits change totals only.
- Awards never affect scores. Tied players share an award, zero counts earn nothing, and the streak award requires at least two rounds. Undo restores counters, rematches start fresh and older saves flag partial statistics. No probability hints appear during play.


## v1.6.1 animation preview

- Hit and forced draws flip a card from the deck. Four unique numbers light the progress track, five add gold edges and six highlight the last slot. Sound adds a soft heartbeat at six while the player decides.
- A bust highlights the matching numbers, breaks the pair and rolls the round score down to zero. A duplicate removed by Second Chance leaves the score intact. Lucky 7 fans out the seven distinct numbers and shows the +15 bonus.
- Tap the animation or press Escape to skip it. Quick mode speeds up the sequence. The decision clock and Quick auto-continue wait until the animation has ended. System Reduce Motion skips the animation and heartbeat.
- `motion.js` and `motion.css` handle presentation. The engine resolves and saves each action before playback. Refreshing or switching tabs during a reveal keeps the resolved result. Include both files and `assets/cards/lucky-back.svg` in downloaded builds.
