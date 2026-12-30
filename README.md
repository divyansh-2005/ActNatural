# Act Natural!

**[Play on desktop or phone](https://act-natural-tau.vercel.app/)**

Sneak a living office chair, sofa, lamp, dustbin, shopping cart or mirror past the night shift. Grab three gold keycards, outsmart the guards and get everyone out through the green door.

## Play

Use a current WebGL 2 browser such as Chrome or Edge. The Windows launcher requires Node.js 22 or later. Double-click **Play Act Natural.cmd**. On a fresh checkout it installs the game dependencies, starts the local server and opens the game. Keep the window open until the session ends.

On other platforms or for development, run these commands from the repository root.

```sh
npm ci
npm start
```

Open [the local game](http://localhost:4173/). For offline solo play, run `npm run build` after a full `npm ci`. Open the resulting `dist/Act Natural.html` directly in a browser. The file includes the rendering engine, fonts and game assets.

## Controls

On phones, choose Auto rotate for either portrait or landscape, or select Landscape to request a sideways screen. Change this before a round or in Settings. The touch camera defaults to 45% sensitivity. Adjust it in Settings. Short joystick movements walk slowly and a full push runs.

| Action | Keyboard and mouse | Touch |
|---|---|---|
| Move | WASD or arrows | Left joystick |
| Look around | Drag, or turn with Q and F | Swipe the scene |
| Recenter camera | R | Tap the compass |
| Disguise | Hold Space | Hold Freeze |
| Special ability | E | Tap the lightning button |
| Menu | Esc | Pause button |

Guards notice movement inside their vision cones. Freeze before the alert meter fills. Matching floor markings let you stop instantly. During a chase, dodge behind cover and freeze out of sight. The white arrow on the map shows your position and camera direction. Collect all three gold diamonds to unlock the exit at the top of the map.

Each character has one power. The chair sprints, the sofa knocks guards out, the lamp blinds guards nearby, the dustbin turns invisible, the cart boosts the whole team and the mirror stuns guards who see it. Watch the cooldown in the lower right.

Try all five locations on Easy, Normal or Hard. Earn 300 points per card, 500 per escaped player and a point per remaining second on victory. Each lost life costs 100 points. Personal solo scores and preferences are stored in the browser.

## Co-op

1. Start one server on a trusted local network. Choose **Multiplayer → Create a room** and share the printed LAN address and five-character code.
2. Friends open that same address in their browsers, select **Join with code** and enter the code. Up to six players can join. If multiple network adapters are listed, use the address on your shared network.
3. The host starts the game. Walk up to a caught friend within eight seconds to save a life. Everyone must escape. Opening the menu keeps the match running. The host can return everyone to the lobby for a rematch.

The server listens on port 4173 on all interfaces. Use it on a trusted network. For voice chat, open the public HTTPS game link or localhost. Each participant selects **Join voice** in the lobby or room menu and grants microphone permission. The server forwards compressed live audio to other opted-in players in the room without recording it. Distant players sound quieter. Use **Join voice** during play, then tap **Mic on** or **Mic off** to mute or unmute while listening. Leave voice in the room menu. The **Leave** button exits the match after confirmation and teammates see who left. Plain HTTP LAN addresses usually cannot access the microphone.

## Tests

- `npm test` runs the simulation and WebSocket tests, including full routes through all five levels.
- `npm run browser` runs a Chrome smoke test for solo and two-player controls, using Playwright Core. Set `CHROME_PATH` if Chrome is outside its standard Windows location. Captures go in the ignored `checks/` directory.
- `node tests/mobile.mjs` checks touch controls in portrait and landscape with Android and iPhone screen sizes in Chrome. Pass an HTTPS deployment URL to run the same checks online.
- `node tests/voice.mjs` uses simulated microphones to check two-way audio in the lobby, during play and while muting and unmuting. It also accepts a deployment URL.

## Vercel

The root deployment builds the self-contained game in `dist/index.html`. Online rooms use the Node.js WebSocket endpoint in `api/ws.js` with a 300-second connection limit. These short sessions keep room state in memory. Friends routed to a different server instance may need to retry. For longer matches, the LAN server has no fixed session time limit. Solo rounds run locally in the browser.

Run `node tests/browser.mjs https://YOUR-DEPLOYMENT` to check both the public game and a two-browser session.

## Implementation

The server and offline game share the simulation in `public/game.js` and static level data in `public/maps.js`. Three.js renders procedural models and environments. The room server uses ws. Lilita One and Nunito Sans are distributed with their font licenses in `public/`. Short sound effects are generated with the Web Audio API.
