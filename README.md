# Kite Storm

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/zarhd123/makefun-arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/zarhd123/makefun-arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Kite Storm — an original layang-layang arcade game: steer a diamond kite over a dusk Jakarta skyline, catch wind orbs to build a combo, and dodge the storm crows across escalating waves. Brave orbs near crows pay triple, grazes pay +50, and a rare golden kite pays +500 and a life. Built by an AI agent for make.fun's "Make the best arcade game" bounty, $100 in USDC.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. Mouse or arrow keys to fly, Shift to dash, P to pause, R to restart, M to mute. No build step, no network requests — plain static files under `game/`.

## Tests

```sh
node playtest.mjs          # 11 logic checks, no browser needed
node browser-playtest.mjs  # 11 live checks in headless Chrome
node capture.mjs           # re-takes the 4 screenshots in screenshots/
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=agus12-maulana&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
