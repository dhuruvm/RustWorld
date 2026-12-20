# Greyline

Greyline is a low-poly PS1-style parkour speedrun and shared-world exploration game. The world is named **WE ARE IN RUSTWORLD**; every runner shares the same deterministic course seed. The RustWorld worldmark is a pixelated, silver-beveled original asset; regenerate it on Windows with `.\tools\build-rustworld-worldmark.ps1`.

## Run

Requires Node.js 18 or newer.

On mobile, tapping Play requests fullscreen so browser controls do not cover the game. If the browser blocks that request, use the in-game fullscreen control; browsers without document fullscreen support need Greyline opened from the device's home screen for a chrome-free view.

```powershell
npm install
npm start
```

`npm start` serves a local relay for development at `http://127.0.0.1:8080`; it does not provide account APIs. A player can enter a runner name once and play solo without a password; the local profile, personal bests, ghosts, checkpoints, career stats and settings stay in that browser. The Settings page can clear all Greyline-local saves without affecting an online account. Sign in or create an account only to use shared online play; account names, tags and portraits are stored in Neon. The game does not store player IP addresses or email addresses.

Every client joins the same `GREYLINE-ONE` world and course seed; room codes are intentionally not used. Up to 32 runners can share the room. Their ghost avatars are visual-only and never collide with the course or each other.

The main menu offers **Speedrun**, **Training** and a separate **Runner Records** page. Training never records personal bests; the optional **Clean / No Falls** challenge disqualifies a run's PB after a fall. Runner Records shows profile-local playtime, distance, best distance, runs, falls and structures destroyed. It is not a trusted global leaderboard: saved checkpoint practice is ineligible for a new Speedrun PB, and the menu clearly identifies local records. The menu background is the live-rendered game scene, not a downloaded video, so it avoids an extra video asset and its loading delay.

The first Play opens a short, skippable relay briefing with captions timed to the supplied ElevenLabs voice recording. The processed clip has restrained bit-crush, echo and modulation for an unstable relay signal, with limiting to preserve speech clarity; if it cannot load, the browser's local speech synthesis is used when available. Captions remain usable without speech support or when sound is muted. The Settings page can replay the briefing; Escape returns to the menu. The processed recording is `assets/audio/relay-voice-glitch.ogg`.

Speedrun progress is saved per local profile. A compatible save can continue from the latest checkpoint, reached at each ten-platform split, using the same course seed and generator version. When the course generator changes, Greyline resets the incompatible checkpoint, starts a fresh personal-best key for the new layout, and preserves career stats and world damage; prior best-time data is left untouched in the browser. Destroyed skyline buildings and career stats otherwise persist across reloads. If a future game version cannot safely load a save, it preserves that save instead of overwriting it.

The course extends indefinitely from deterministic chunks across Ash, Rust, Undercity and Relay biomes, with varied landmarks and structures for exploration. Only the opening biome's Titan model is required before play; later biome Titans are fetched just before their biome, so players do not wait for or download models they never reach. Seeded structures now use seven archetypes—liminal side rooms, stairwell loops, split-level atria, switchyards, archive bays, catwalks and observatories—with hashed variants and irregular 12–20-platform spacing instead of a fixed repeating sequence. Optional side spaces add exploration while the main running lane stays open. The shared course remains deterministic so runners still see the same route; a seed reproduces its exact layout. Speedrun and Training modes, the optional Clean / No Falls challenge, personal bests and ghosts support replayable mastery practice. The Rust Galaxy artifact can be thrown to create a visual disruption event for other runners in the shared room; it does not damage or physically affect them.

Speedrun sprint speed now rises deterministically from 9.4 to 11.0 m/s over the first 90 active run seconds with a smooth ease; input direction remains immediate and Training keeps its fixed speed. Air movement uses Quake/Source-style projection-limited acceleration: steer with view-relative WASD or the mobile stick, build speed by pairing a strafe direction with a smooth view sweep, counter-steer to brake, and keep total air speed under a fixed 17 m/s cap. Mouse turn speed no longer applies artificial air drag; no-input jumps conserve horizontal momentum. These are familiar speedrun movement principles adapted to Greyline's shorter jumps and bounded parkour routes, rather than a copy of either game's full movement model.

During active runs, distant sky missiles periodically strike intact decorative skyline structures ahead and within view, with an inbound callout, 3D fireballs, world lighting, smoke, shockwaves and outward-flying debris. Impacts collapse their geometry and collision, and the damage persists for the local profile, so advancing into new skyline brings fresh targets. Titan strikes likewise use visible depth-tested target rings, world-space lighting, debris and distance-based camera rumble; debris shards reuse the destroyed object's face materials and textures instead of being tinted to the impact color. Neither Titans nor missiles target or physically affect the player. The retro render keeps its low-resolution look with clearer vertex detail and color steps, while event callouts stay compact and out of the center. Full-screen grain, scanlines, vignette and speed streaks are removed. The Calm FX setting reduces particles, world-light intensity and camera shake.

Impact, explosion, movement and interface sounds use varied samples from Kenney's CC0 Impact, Sci-Fi and Interface packs, layered with the existing procedural audio. The pack license files are kept beside the assets in `assets/audio/`; procedural cues remain as fallbacks if samples fail to load. Titan and bombardment debris shards are rendered as instanced batches instead of individual meshes to reduce draw calls during impacts.

Runs are built around readable mastery feedback rather than coercive streaks: stable splits, optional challenges, local PB/ghosts and named shared-world presence. Self-determination research emphasizes autonomy, competence and relatedness; Greyline supports these through optional Training/Clean modes, precise timing feedback and non-colliding multiplayer rather than mandatory attendance or punitive rewards.

## Accounts and multiplayer security

Registration and sign-in use Vercel BotID Basic checks. Passwords are stored as salted scrypt hashes; opaque session tokens are hashed in Neon and delivered in `HttpOnly`, `Secure`, `SameSite=Strict` cookies. Sessions expire after 30 days. Username sign-in has no email-based password recovery, so players must keep their password safe. Local guest profiles are not authenticated and cannot join shared rooms; production multiplayer requires a valid account session and always uses the account's verified name. Account rows are not automatically deleted, and the application does not retain player IP addresses.

Apply the idempotent account schema once after linking the Vercel project and connecting its Neon `DATABASE_URL`:

```powershell
npx vercel@latest env run -e production -- npm run migrate
```

The production WebSocket function requires a valid database session and takes each runner's name from the account record, not from client messages. Existing sockets revalidate their session while active. Shared-world room state is still held in function memory; Vercel may split players across instances, so reliable cross-instance rooms need shared state such as Redis ([Vercel WebSockets guidance](https://vercel.com/docs/functions/websockets)).

## Vercel deployment with optional DuckDNS

The Vercel build publishes the static game files from `dist/`, the BotID browser bundle and a Node.js WebSocket Function. A rewrite sends `/multiplayer` to that function, so the `*.vercel.app` deployment can host the frontend and relay without your home router. The optional Caddy setup now proxies the full site, auth endpoints and WebSocket traffic to the same Vercel deployment; it no longer exposes the local unauthenticated relay.

This setup needs a Vercel account, Docker Engine with Compose v2, a registered DuckDNS name and token, a public IPv4 address, and router/firewall forwarding for TCP 80/443. If your ISP uses carrier-grade NAT, direct inbound hosting needs a public server or a tunnel instead.

DuckDNS manages A and TXT records but does not provide the CNAME record Vercel requires for a subdomain custom domain, so use the Caddy front end rather than pointing the DuckDNS hostname directly at Vercel. Blocked inbound ports only affect the custom DuckDNS/Caddy path; the Vercel hostname remains available without router access.

Deploy the game with the Vercel CLI from the project directory:

```powershell
npx vercel@latest login
npx vercel@latest --prod
```

The current Vercel production URL is `https://rusttworld.vercel.app`. It serves the game and its WebSocket Function directly. DuckDNS/Caddy remains an optional custom-hostname path and still requires a reachable public host.

For the optional Caddy setup, register the `rustworld` subdomain in your DuckDNS account and put its token in `DUCKDNS_TOKEN`. The Caddyfile proxies to the current production URL `rusttworld.vercel.app`; update that upstream if you change the Vercel production alias. The provided `.env.example` shows the DuckDNS setting.

DuckDNS points `rustworld.duckdns.org` at your public IP; Caddy uses the Vercel deployment hostname as its HTTPS upstream. This fronts the Vercel site with the requested DuckDNS URL without requiring Vercel to manage DuckDNS records. To make the hostname available, forward TCP 80/443 (and optionally UDP 443) from your router to the Docker host. Then run:

```powershell
docker compose up -d --build
docker compose ps
docker compose logs -f caddy
```

Caddy automatically obtains and renews HTTPS for `https://rustworld.duckdns.org` once DNS and port forwarding are correct. Verify the hostname from outside your home network. Direct visits to the Vercel `*.vercel.app` URL use the same authenticated WebSocket Function.

## Relay security and LAN play

The shared-world runner positions are visual-only and do not collide. The server validates message shape and bounds, but it does not authoritatively simulate physics or validate speedrun times. Account authentication secures identity and access; it does not make client-reported movement or times cheat-proof.

Do not bind the standalone development relay to a public or untrusted network; use the authenticated Vercel endpoint for shared-world play.

The standalone `npm start` server is for local relay development only; it does not provide the Vercel account API or database-backed authentication. Use the deployed Vercel site for persistent accounts and authenticated multiplayer. Do not expose the standalone relay to the public internet.

Run the focused server tests with:

```powershell
npm test
```

## Controls

- WASD / arrows: immediate raw ground direction changes that preserve run speed. In air, movement accelerates along the view-relative input direction; pair A/D or the stick's side input with a smooth camera sweep to gain speed, and steer opposite your travel to brake. Airspeed is capped at 17 m/s and horizontal momentum carries when no direction is pressed. Mouse look is linear and requests raw/unadjusted pointer input. Browsers without raw support use standard pointer lock, and click-drag look remains available if pointer lock is blocked.
- Space: jump; release early for a short hop.
- Q: one forward air burst per jump; it recharges when you land.
- C / Ctrl: slide or crouch.
- F / click: throw or recall the Rust Galaxy parametric artifact.
- Shift: walk; J: toggle jump/slide assist.
- Wallruns add a small capped entry boost, gently build toward an 8.2 m/s target, and hold the player just off the wall face. Wall jumps retain tangent speed and add separate outward and input-aligned impulses; the physics simulation runs at a fixed 60 Hz with camera interpolation.
- Mobile: a fixed left-hand virtual stick has a radial deadzone and smoothly scaled movement; swipe the right side to look, and use the lower-right action cluster for burst, Galaxy, jump and slide. The controls stay within safe-area insets, have 54 px minimum action-button height, and reset held input on focus loss or rotation. The bottom HUD opens the menu or a restart confirmation. This follows guidance to keep touch controls large and well spaced ([Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/ensure-interactive-elements-virtual-controls-are-large-and-well-spaced-particularly-on-small-or-touch-screens/); [Android touch targets](https://developer.android.com/guide/topics/ui/accessibility/apps#touch-targets)). Press Escape to pause or open the menu.
- Desktop HUD action hints show the actual bindings (Q, F, Space and C) and can be hidden from Settings; touch action buttons remain available. Galaxy's hint describes throwing and recalling the artifact.
- Restarting from the HUD or with T requires confirmation. The burst meter exposes its ready/spent state to assistive technology; a stationary active run displays STALLED.
- The run HUD uses VT323 terminal lettering, phosphor-green telemetry, paper-gray labels and frames.
- The main menu uses the same VT323 lettering, HUD palette and thin terminal-style frames.
- While airborne, the camera eases into a wider field of view and displays an AIR cue. The optional FPS counter is in Settings; internal and output resolution adapt down when measured frame rate stays below 52 FPS and recover above 58 FPS. Career stats save at checkpoints, every 15 seconds, and when a run pauses, avoiding synchronous writes for each distance update.

## Design and research notes

Speedrun engagement is built around one stable shared course seed, readable splits, personal-best comparison, and a visible skill-based movement option. Optional assist and the shared room preserve player choice; network runners make shared practice possible without making multiplayer mandatory or attaching rewards to daily attendance.

This is a design interpretation of motivation research, not a claim that one mechanic works for every player:

- The air-control acceleration follows the projection-limited pattern visible in the open Quake III movement source and Valve's Source SDK `AirAccelerate`: project velocity onto the intended direction, accelerate only the remaining component up to a wish-speed cap, and separately bound overall game speed. Greyline adapts that technique to its 60 Hz simulation, 3 m/s air wish cap, and 17 m/s total cap, rather than reproducing those games' full physics. [id Software Quake III `PM_Accelerate` and `PM_AirMove`](https://github.com/id-Software/Quake-III-Arena/blob/master/code/game/bg_pmove.c); [Valve Source SDK `AirAccelerate` and `AirMove`](https://github.com/ValveSoftware/source-sdk-2013/blob/master/src/game/shared/gamemovement.cpp#L1706-L1794).

- Ryan and Deci's self-determination framework identifies autonomy, competence and relatedness as supports for sustained, high-quality engagement. Greyline maps these to optional movement assistance and routing, PB/split feedback, and named room play. [Ryan & Deci, 2000](https://doi.org/10.1207/S15327965PLI1104_01); [theory overview](https://selfdeterminationtheory.org/theory/).
- Ryan, Rigby and Przybylski apply self-determination theory to video-game motivation, while Przybylski, Rigby and Ryan review a related model of game engagement. These are useful design lenses, not a formula that guarantees retention. [Ryan et al., 2006](https://doi.org/10.1007/s11031-006-9051-8); [Przybylski et al., 2010](https://doi.org/10.1037/a0019440).
- The Strong's account of preserving speedrunning describes practice, strategy sharing, recorded runs and community events as part of the activity, not just leaderboard records. That supports the lightweight shared-room feature and replayable, comparable runs. [Eva, The Strong Museum of Play, 2020](https://www.museumofplay.org/blog/saving-speedrunning-and-digital-communities/).

Multiplayer transmits short-lived positions for visual comparison only. The server validates message shape and bounds and forces every connection into the shared room, but it does not authoritatively simulate physics, save scores or prevent modified clients from spoofing times. Therefore Runner Records is intentionally local-only; a fair public ranking requires server-verified runs.

Playtesting should look for where players lose clarity or control: whether they understand the route, choose to explore a branch, recover from a fall, and want to try improving a split. Playtime and return frequency are descriptive signals, not targets or evidence of fun by themselves; Greyline does not require daily attendance, streaks or escalating rewards.
