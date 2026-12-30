# Act Natural! — development handoff

Updated 2026-12-29. Release 1.0.0. The main agent integrated the work of three specialists into a complete 3D furniture stealth game.

## Current checkpoint

The six furniture models now rest directly on their bases or wheels in menus and gameplay. Guards retain their walking animation.

- Node 22 and npm are installed. Dependencies installed locally. Use npm.cmd on Windows if script execution is disabled. Browser JS uses native ES modules and a Three.js import map. Solo runs in the browser. The room server runs on LAN or Vercel.
- Gameplay agent completed public/game.js and public/maps.js. Five maps, three difficulty settings, six furniture types, three collectible keycards, guards, cover, abilities, rescue, exit, scoring and end states. Automated play completed all five normal maps. See tests/game.test.js.
- Multiplayer agent completed server.js and public/network.js. Authoritative 60 Hz simulation, 20 Hz snapshots, LAN rooms for 2–6 players, lobby, rematch, host migration, optional proximity voice on localhost or HTTPS. Four suites passed, two WebSocket clients completed a full Easy round. See tests/network.test.js.
- World agent built public/world.js and public/art/*.js. Chrome render checks covered the menu, all six hero models and all five levels. Camera cutaways and multiplayer interpolation are complete.
- Orchestrator completed public/main.js, index.html, style.css, icons.js, hud.js and effects.js. Menus, settings, keyboard, mouse, touch, scoring, local records, replay, lobby and network integration are complete. Fonts and licenses are in public. Short gameplay effects use Web Audio. Background music was unavailable for packaging.

## Verification and resuming

The title camera now stays inside the showroom at near-square window sizes. Run node tests/menu.mjs to verify the characters remain visible after resizing, including the reported 665 × 611 viewport. The test accepts an optional production URL.

1. All 21 simulation and network tests passed. Run npm test to repeat. Full gameplay routes and multiplayer rematches have automated coverage.
2. The Chrome integration test passed for solo controls, pause, help, a two-client room and multiplayer movement. Run npm run browser to repeat. The in-browser checks used one computer. Testing on separate physical devices and real microphones remains unverified.
3. Double-click Play Act Natural.cmd to launch on Windows. See README.md for setup. Build the self-contained solo edition with npm run build. The generated dist/Act Natural.html passed Chrome offline controls and pause tests. Generated files stay out of Git.
4. Repository target is https://github.com/divyansh-2005/ActNatural on main. Check git status and git log before editing. Rerun the tests and rebuild the solo HTML after changes.

## Phone and online release

The three agents resumed after the usage reset. Gameplay reviewed landscape transitions, the sensitivity slider and voice controls. Multiplayer reviewed consent, interrupted audio and disconnects. World checked phone rendering and rotation. The desktop test now selects visible buttons so it cannot click the hidden rotation screen. The voice test also checks leaving and rejoining in a round. Run all three browser checks against the production link after publishing.

Phones default to Auto rotate. Players can opt into Landscape during setup or in Settings. The in-game microphone toggle keeps incoming audio active. A departure notice names the player who left. Obstructions now fade without losing height. Touch camera sensitivity defaults to 45% and a progressive joystick filters small accidental movements. Voice now runs through the room WebSocket with explicit opt-in, replacing direct WebRTC connections. Both users must join voice on HTTPS or localhost. Run node tests/voice.mjs with the production URL to check non-silent simulated audio in both directions and microphone shutdown.

Production is live at https://act-natural-tau.vercel.app/ starting with commit 5c07a12. Both solo and two-player browser sessions passed against the public URL. The live touch test passed portrait and landscape at 320×568, 360×740 and 390×844 using Chrome emulation. Further testing of the offline bundle showed occasional missed taps after a multi-touch gesture. The compass now responds on pointer down and the test waits for the compass before comparing the minimap arrow. The public deployment was made with the Vercel CLI. Future pushes are not configured for automatic deployment.

- The initial source release was pushed to main at 15d5919. The next release adds phone controls, portrait framing and a compact landscape interface. Run node tests/mobile.mjs for touch emulation in Chrome. A real Safari or Android device has not been tested.
- The Vercel project is act-natural. The deployment uses vercel.json, the dist/index.html bundle and api/ws.js. The hosted room server is ephemeral, with a 300-second connection cap. For longer co-op sessions use the local server. Phone players on the same Wi-Fi can open the LAN address printed by the launcher.
- Both tests/browser.mjs and tests/mobile.mjs accept a live HTTPS URL as the first argument. No Vercel credentials or local project links belong in this repository.

## Game rules

WASD movement relative to camera. Drag to look, R to recenter, hold Space to freeze before alert fills, E to activate an ability. Break line of sight during a chase. Collect all three cards and reach the north exit. Teammates can rescue each other by touch. All players must escape before time or team lives run out.
