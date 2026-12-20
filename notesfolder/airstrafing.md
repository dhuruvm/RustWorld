# Airstrafing across Quake-derived movement

Source: [Okay, but how does airstrafing ACTUALLY work?](https://www.youtube.com/watch?v=gRqoXy-0d84) by zweek (37:13).

## What airstrafing means

Airstrafing is an air-control pattern that changes the travel direction while adding speed. It is commonly combined with bunnyhopping: repeated jumps avoid or reduce the ground-friction slowdown that would otherwise erase air-speed gains. The video stresses that this behavior belongs to a family of related movement implementations, not to one engine label alone. (00:45-02:00)

## Quake I / Source-style acceleration

The central distinction is between the player's current velocity and the direction/speed requested by input. Input plus camera orientation forms a world-space **wish direction**. The acceleration routine compares that direction with current velocity using a dot product, then adds a limited vector in the wish direction.

A simplified version of the narrated Quake I / Source-style air-acceleration logic is:

```text
wish_dir        = normalize(world_space_input)
raw_wish_speed  = length(world_space_input)
wish_speed_cap  = min(raw_wish_speed, 30)
current_speed   = dot(velocity, wish_dir)
add_speed       = max(0, wish_speed_cap - current_speed)
accel_budget    = accel_constant * frame_time * raw_wish_speed
accel_step      = min(add_speed, accel_budget)
velocity        = velocity + wish_dir * accel_step
```

The 30-unit cap and the uncapped `raw_wish_speed` have different jobs in the narrated routine: the capped value limits how much speed can be added along the requested direction, while the full desired speed participates in the per-frame acceleration budget. Variable names differ across code versions, so treat this as a conceptual form, not a drop-in implementation. The video uses an acceleration constant of 10 and a ground wish speed up to 320 in its Quake I walkthrough. (03:00-07:30)

### Why a sideways input can gain speed

When wish direction is perpendicular to velocity, the dot product is zero. There is room under the wish-speed allowance, so the routine can add a sideways vector. That vector rotates the velocity and increases its total length: it adds speed without simply pushing forward. To keep doing this, the player turns the camera while holding a corresponding strafe key so that the requested direction stays near the useful angle.

The ideal is not a perfectly fixed 90-degree angle in every situation. The 30-unit allowance gives some tolerance: turning too slowly generally gives less gain; turning too far can make the added vector oppose existing motion and lose speed. At higher speeds, the best angle trends toward 90 degrees. The narrated optimum is also frame-time dependent; the creator notes a shift slightly ahead of 90 degrees at frame rates around 106 FPS and above. (08:30-12:30)

The acceleration vector's fixed-size limit does **not** mean the player's speed rises by that same amount every frame. The actual change in speed is the difference between the lengths of the old and new velocity vectors. As speed grows, a sideways increment is a smaller fraction of the existing velocity, so both turning and further speed gain become less pronounced. Repeated landings can eventually remove the gained speed through friction. (11:00-13:20)

## How later games change the behavior

- **Counter-Strike / Team Fortress:** the video describes landing-time speed reduction as a way to limit bunnyhopping. The air-acceleration logic can remain while repeated ground contact prevents indefinite speed accumulation. (13:00-14:00)
- **Half-Life 2:** a backward impulse tied to view direction is used in an attempted bunnyhop fix. Since the player can turn the view and compensate with movement keys, the fix has directional side effects. (14:00-16:00)
- **Titanfall / Apex Legends:** the video discusses speed restrictions plus **strafe lurch**. In the narrated Titanfall behavior, pressing a movement key within 0.4 seconds after jumping creates an immediate impulse that redirects motion while costing some speed. Repeated key taps can trade speed for a sharper turn (tapstrafing). Apex is described as reducing speed over several landings rather than with the same immediate clamp. (17:30-19:30)
- **Quake II and later Quake branch:** Quake II lowers the acceleration factor from 10 to 1 and removes the 30-unit wish-speed clipping snippet discussed for Quake I. The smaller acceleration budget changes the best angle: the player seeks a more forward-facing direction to maximize the useful capped acceleration, and the angle shifts as speed changes. The video also discusses beat-strafe variants for changing directions and maintaining comfortable or efficient input patterns. (19:30-24:30)
- **Quake III / Doom 3:** the video says the main acceleration approach persists through this branch and Doom 3. Quake III also contains an alternate air-movement function that is not used in the ordinary path discussed. (24:30-26:00)
- **Modern Doom (2016 / Eternal):** air movement is described as a redesigned, more direct form of control rather than classic Quake-style acceleration. The creator hypothesizes that it may be based on a modified unused Quake III function, but explicitly says this cannot be confirmed from released source code. Treat this as a hypothesis, not a fact. (25:00-29:00)
- **Call of Duty:** the final section compares multiple titles and shows that sharing an engine lineage does not imply identical movement. Air control, landing speed reduction, stamina, and later movement abilities differ by game/version. Avoid assuming that a label such as "Quake 3 engine" predicts a specific air-strafe feel. (29:00-end)

## Cross-game source check

The same word, *air control*, covers materially different systems. The following comparison uses the game's own movement source where it is available, and keeps the video observations separate from code-verified facts:

| Family / example | What the source or cited analysis supports | Design implication |
| --- | --- | --- |
| Quake III Arena | id Software's `PM_AirMove` builds a view-relative wish direction, then `PM_Accelerate` compares velocity projected onto that direction and applies a bounded acceleration step. The ordinary path has `pm_airaccelerate` set to 1.0. | The useful input is a direction for an acceleration vector; it does not overwrite momentum. |
| Source SDK 2013 | Valve separates `AirMove` and `AirAccelerate`; `GetAirSpeedCap()` defaults to 30 game units in the SDK header. This is a separate implementation and unit scale, not a value to copy into Greyline. | Keep the wish-direction cap distinct from the total velocity cap. |
| Titanfall 2 / Apex Legends | The cited video describes Titanfall's jump-time strafe lurch and tap-strafe direction changes, and discusses Apex landing speed reductions. These are title- and version-specific behaviors, not the Quake acceleration equation. | Do not bolt an impulse/landing rule onto Greyline's air acceleration without a separately tested feature. |
| Mirror's Edge | The cited kickglitch analysis concerns movement-state transitions and impulses, not a universal air-strafe formula. | Preserve wall and mantle mechanics as distinct movement branches. |

Primary code references: [id Software Quake III Arena `bg_pmove.c`](https://github.com/id-Software/Quake-III-Arena/blob/master/code/game/bg_pmove.c) (`PM_AirMove`, `PM_Accelerate`) and [Valve Source SDK 2013 `gamemovement.cpp`](https://github.com/ValveSoftware/source-sdk-2013/blob/master/src/game/shared/gamemovement.cpp) / [`gamemovement.h`](https://github.com/ValveSoftware/source-sdk-2013/blob/master/src/game/shared/gamemovement.h) (`AirMove`, `AirAccelerate`, `GetAirSpeedCap`). These are concrete reference implementations, not a claim that every speedrun game uses them. Game-specific claims above are attributed to the zweek video's chapters and remain version-sensitive.

## Greyline tuning decision

Greyline uses the Quake-family *shape* of the rule, not its constants: world-space input selects a wish direction, only the velocity component along that direction is compared with the wish-speed allowance, and the per-fixed-step addition is bounded. A deliberate strafe angle can therefore increase total speed while retaining the existing momentum. This is paired with Greyline-specific safeguards and controls:

- Air acceleration is now `6.5`, with a `3.0 m/s` wish-direction allowance. This is a measured, modest increase from `5.5` and `2.6`; the values are in Greyline's units and are not copied from either source game.
- Horizontal air velocity remains hard-capped at `17 m/s`. Ground movement stays immediate/raw-input, and landing friction, wallruns, wall jumps, mantle exits, and the one-per-jump air burst remain separate mechanics.
- The existing camera-turn threshold is retained as a Greyline-specific steering challenge: measured turns below `3 rad/s` allow the directional air-control bonus; turns above it bleed speed. Quake/Source source supports velocity-relative directional acceleration, not a universal "fast mouse movement costs speed" rule.

A fixed-step trajectory regression starts at `9.4 m/s`, steers a lateral wish direction at `2.5 rad/s` for 44 of Greyline's 60 Hz ticks, and verifies that speed builds above `14.3 m/s` without crossing the `17 m/s` cap. This is a deterministic tuning guard, not a claim that all players or all input paths produce that result.

## Practical mental model

1. Build the desired movement direction from input and view orientation.
2. Project current velocity onto that direction; this determines whether the routine thinks there is room to accelerate.
3. Add a capped per-frame vector, not a fixed new total speed.
4. Choose an angle that makes the added vector increase the magnitude of the total velocity.
5. Account for the rules that act between jumps: landing friction, speed caps, movement-state changes, and frame-time scaling.

This model explains why air acceleration can feel counterintuitive: the controls pick the acceleration vector, while existing momentum continues to determine where the player is actually moving.

## Greyline design takeaway

Greyline uses a bounded Quake/Source-inspired air-acceleration branch (`accelA: 6.5`, `airWishCap: 3.0`) and limits horizontal air speed to 17 m/s. Ground steering is immediate and preserves current run speed. The game-specific constants remain independent of the source games and should be tuned through measured runs.

For wallrunning, the current code projects velocity along the wall, adds a capped 0.6 m/s entry boost, eases toward an 8.2 m/s target, and constrains the player just outside the wall face. A wall jump retains tangent speed and adds up to 1.2 m/s along the wall, 4.2 m/s outward, and 8.4 m/s upward. These are explicit Greyline choices, not copied equivalents of the games in this video. A controlled test should record speed, wall offset, and landing distance separately.

## Limits

The video moves between source-code walkthroughs, observed gameplay, and interpretation. The Quake-family code explanation is presented as source-based; some cross-game descriptions are necessarily version-specific. The modern Doom reconstruction is explicitly unverified. Any port to another game should first confirm the exact movement code and units for that game.
