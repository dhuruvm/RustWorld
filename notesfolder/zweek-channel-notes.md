# zweek channel notes

Channel: [zweek videos](https://www.youtube.com/@zweekSR/videos)

## Scope and method

The public Videos listing contained 17 videos totaling about 4 hours 40 minutes when checked on 2026-12-18. English caption tracks were available for 14 videos; the 81-minute Any% run, the Effect & Cause 2 sub-three-minute clip, and Grapple Gauntlet had no English subtitle track available through the listing used here.

These are notes based on the available English captions, video descriptions, and chapter metadata. I did not watch 4h40m of footage end to end. For the three videos without English captions, the notes are deliberately limited to their titles and published chapter/description information; they are not visual route analyses. Caption timing and wording can be imperfect, especially where captions are automated. The notes paraphrase the source and distinguish documented mechanics from speculation.

## Channel-wide themes

- The strongest technical videos move from an odd in-game result to a testable model: isolate variables, inspect velocity or source code, then check whether the model predicts observed results.
- Timing and state transitions repeatedly matter as much as acceleration: a jump buffer, a wallrun state, a moving platform, or a button sampled on a particular frame can change the movement outcome.
- Speedrunning movement is a system, not a single trick. Collision response, view-relative inputs, target speed, friction, health, platform motion, and frame timing all interact.
- The channel also documents the community around the mechanics: how techniques spread, how tool assistance is debated, and how rules can preserve competition while making practice more consistent.
- Greyline should borrow the investigation methods, not another game's constants. See the [movement video notes](README.md) for a comparison with Greyline's current speed cap and wall-jump implementation.

## Notes by video

### 1. Pushing boxes in Half-Life makes you go REALLY fast

[Watch](https://youtu.be/-OoYxBF9ZQw) - 25:14. Chapters: Intro; Groundwork; The source code; Simulating Obbos; Frame rates; The patch(es); Grand finale.

- The video explains Half-Life object boosts (often shortened to "obbos") as interactions between the player and pushable entities, rather than as a conventional movement ability. The speedrun uses the boxes for both local speed and larger route skips. (00:00-02:07)
- It inspects the pushable movement and collision code, then models how a box accelerates while remaining in a position where the player can interact with it. The useful setup is constrained by the player's reach and by discrete movement frames; a simulation is used to reason about how far the box can travel before it leaves the interaction window. (02:07-12:22)
- The analysis calls out frame-rate dependence: discrete acceleration and thresholds can change how many frames a setup takes. A later patch for Half-Life's 25th anniversary addressed pushable movement being based on frame rate, so legacy speedrun behavior and patched behavior should not be assumed identical. (12:22-21:45)
- The finale compares the patch changes and spots a small additional behavior around the use/push state. The larger takeaway is to diff real code changes and test the exact build used by a run rather than relying on old route folklore. (21:45-end)

### 2. Jumping off walls is really complicated, actually

See [Jumping off walls is really complicated, actually](https://youtu.be/Vk_RaEgux2Q) and the detailed [Titanfall 2 wallkick notes](titanfall-2-wallkicks.md). The central insight is that a wallkick combines contact loss, wall friction, input-dependent wallrun behavior, and a wall-jump impulse; optimizing only one of those can give the wrong answer. (01:15-23:35)

### 3. The code behind Mirror's Edge's accidental double jump

See [The code behind Mirror's Edge's accidental double jump](https://youtu.be/16MkStKYmJE) and the detailed [Mirror's Edge kickglitch notes](mirrors-edge-kickglitch.md). The kickglitch depends on the kick animation's jump window, velocity rotation and scaling, and transitions between wallrunning, walking, and airborne states. (01:11-10:28)

### 4. Okay, but how does airstrafing ACTUALLY work?

See [Okay, but how does airstrafing ACTUALLY work?](https://youtu.be/gRqoXy-0d84) and the detailed [airstrafing notes](airstrafing.md). The Quake/Source explanation centers on wish direction, a velocity dot product, a capped acceleration vector, and the way engine-specific landing rules alter the result. (00:45-36:13)

### 5. The tech that nearly ruined Titanfall Speedruns (and how we fixed it)

[Watch](https://youtu.be/Cwa0qbDx2dA) - 23:44. Chapters: the discovery; why it is faster; the problem; how to fix it; concerns.

- The featured crouch-kick route produces wall-jump outcomes beyond the speed gains expected from the ordinary wall-jump model. The narration describes crouching near a wall as avoiding the ordinary wallrun transition while retaining an airborne jump resource, which enables unusually strong/repeatable movement sequences. It can chain into large speed gains, making this tech unusually influential because wallkicks are common throughout a full run. (01:01-06:58, 12:30-13:30)
- Titanfall samples button input on rendered frames. A narrow timing window therefore makes a physical press sensitive to millisecond-scale input delay and frame phase; identical-looking attempts can succeed or fail. The video illustrates the problem with input timing measurements and explains why timing is especially punishing at 60 FPS. (06:58-12:30)
- The community explores a fixed input-buffering aid inspired by consistency tools in other speedrun communities. The length of the buffer matters: too long a buffer can change the move rather than merely make its intended timing reliable. Testing and leaderboard policy are treated as community decisions, not as purely technical questions. (12:30-18:00)
- The point is not that every assist should be allowed. The point is to separate the movement skill being tested from accidental hardware/input jitter, then make an explicit, community-reviewed rules decision. (17:06-end)

### 6. Going fast when you shouldn't (and other platform bugs)

[Watch](https://youtu.be/2uiL9Dgxwms) - 11:44. Chapters: Dome Launch; Funny Airstrafing; Snuggleslide; Inverse Snuggleslide.

- **Dome Launch:** a moving platform's velocity is combined with player movement. The result can be much larger than the apparent jump because the player's velocity is interpreted relative to the platform in one part of the movement update and then platform motion is applied again in another part. (00:25-03:53)
- **Snuggleslide:** sliding as a moving bridge extends can create an outsized boost. The relevant edge case is how the game changes between platform-relative and world-relative velocity; the platform's movement and the player's slide momentum do not get reconciled as expected. (05:49-08:27)
- **Inverse Snuggleslide:** a TAS uses a jump-off timing that leaves platform velocity in the opposite direction, then reverses direction with a 180-degree tapstrafe. This converts the platform motion into a boost aligned with travel. The theoretical effect scales with the platform's speed. (08:27-end)
- These are examples of moving-frame bugs: always ask whether a velocity is stored in world space or relative to a moving support, and when that conversion occurs. They are highly game-specific and are not good templates for ordinary player movement.

### 7. The mechanic that shaped Titanfall speedruns

[Watch](https://youtu.be/AjPSwwnKm1o) - 19:56. Chapters: What is Strafe Lurch?; Keyboard vs Controller; Pre-Lurch era; Tapstrafe era; Input emulation; No-Lurch era; TAS.

- **Strafe lurch** is a short post-jump response to directional input. The video describes a grace window of roughly 0.4 seconds in which a press can produce a directional impulse; the strength and direction depend on input handling. That impulse can sharply redirect velocity, often with some speed cost. (02:01-04:16)
- The same movement input is not necessarily equivalent on keyboard and controller. The video traces how runners learned the differences, how lurch became an intentional tool for tapstrafing, and how input emulation changed what combinations could be produced. (04:16-13:37)
- It then follows the community's development of no-lurch strategies and tools, including how to use lurch selectively around wallkicks and turns rather than treating it as a universal speed bonus. (13:37-17:18)
- In the TAS discussion, frame-controlled inputs make the timing and direction tradeoffs visible. The broader lesson is that device/input semantics can shape a speedrun meta just as much as the movement physics do. (17:18-end)

### 8. Mach 2 March Tournament Trailer

[Watch](https://youtu.be/HTVNWdQzqbs) - 1:55. A historical promotional trailer for the second Mach 2 Titanfall speedrun tournament; its description says the event was scheduled to begin March 4 and streamed on bryonato's Twitch channel. The English captions are voice-chat fragments rather than a technical explanation. Treat this as community/event context, not a movement tutorial.

### 9. [Former WR] Titanfall 2 Any% Speedrun in 1:17:54

[Watch](https://youtu.be/4lTyTwbg4oA) - 1:21:09. The title identifies it as a former world-record Any% run. No English subtitle track was available, so this is a chapter index, not a narrated route analysis:

| Time | Chapter |
|---|---|
| 00:00 | Gauntlet |
| 03:59 | BT |
| 12:10 | Blood & Rust |
| 17:22 | Abyss 1 |
| 19:29 | Abyss 2 |
| 25:47 | Abyss 3 |
| 28:07 | Effect & Cause 1 |
| 32:10 | Effect & Cause 2 |
| 35:25 | Effect & Cause 3 |
| 37:24 | Beacon 1 |
| 39:55 | Beacon 2 |
| 42:03 | Beacon 3 |
| 52:37 | TBF |
| 57:27 | The Ark |
| 66:50 | Fold Weapon |
| 77:22 | End-of-run reaction |

This recording is useful as a primary route reference, but current records and route details can change. A genuine split-by-split movement analysis would require watching the footage.

### 10. A Guide to Damage boosting in Titanfall 2

[Watch](https://youtu.be/Ec1mtrpow00) - 7:00. Chapters: Anatomy of a Fragboost; Variables; Overexplained Thought Process; Tidbits.

- A fragboost is planned around the desired launch point and trajectory. The narrator recommends beginning the grenade setup several seconds before the target point so the explosion timing lines up with arrival. The blast's position and timing determine the boost direction and magnitude. (00:24-02:23)
- The choice to throw/drop the grenade and the approach to the blast depend on what follows. If the next section needs precise wallkicks or visibility, sacrificing some boost can be safer than maximizing raw speed. Health and regeneration also constrain how much damage can be taken. (02:00-04:00)
- The practical route-building method is goal-first: choose the destination, work backward to the needed launch direction/speed, then adjust grenade timing and movement to arrive there. When no exact setup exists, use a repeatable baseline and small corrections rather than improvising every input. (03:57-05:11)
- Damage boosts are not always useful at very high speed. The video notes a threshold around 1000 game units (about 90 km/h in its conversion), above which a boost may not increase speed in the same way. (05:11-end)

### 11. 2020 Speedrun Recap for Titanfall 2

[Watch](https://youtu.be/4avf_7bGwuQ) - 12:40. Chapters at 00:00, 08:37, and 11:49; the video is an edited year-in-review montage with runner comms, music, and record/PB reactions. The caption track is dominated by those reactions and music, so it does not support a reliable technical breakdown of individual runs. The value here is historical community context; specific records should be checked against the leaderboard and date.

### 12. The first Effect & Cause 2 under 3 Minutes

[Watch](https://youtu.be/55Zz_UD__Ss) - 3:16. No English subtitle track was available. The title and description identify this as an Effect & Cause 2 speedrun milestone under three minutes. Without a transcript or visual review, these notes do not infer the route or tricks used.

### 13. Titanfall 2 just became TASable

[Watch](https://youtu.be/5hRSGVI11A4) - 2:52.

- A TAS (tool-assisted speedrun) records inputs at frame-level precision. In the example described, the game is slowed to 20% speed using `host_timescale`; a script detects wall contact from camera tilt and speed loss. (00:00-01:30)
- The tool grows beyond slow motion: it automates parts of slide-hopping and strafing, enabling precise experiments that are impractical by hand. The video reports the early TAS as more than three seconds faster than the then-current world record; that is a historical comparison, not a current leaderboard claim. (01:30-end)
- The main research value is controlled repeatability: TAS tooling helps test movement hypotheses and discover routes. It is distinct from an ordinary real-time run and should be labeled and governed accordingly.

### 14. Grapple Gauntlet

[Watch](https://youtu.be/nfIKxoVMDbE) - 0:35. No English subtitle track was available; the description only identifies the music. This appears in the channel listing as a short Gauntlet clip, but there is not enough accessible text here to document its grapple path or technique.

### 15. Titanfall 2 fast brute fight "tutorial"

[Watch](https://youtu.be/mV4SFh1jaPA) - 1:59.

- The narrated strategy stores damage in the Vortex Shield and releases it as a concentrated burst, rather than waiting through the slower Acolyte Pod damage cycle. (00:00-00:45)
- Shot timing is tied to the Brute's movement and shield animation. The video says the enemy's left/right dodge is a major determinant of whether the one-shot sequence works; the player continues aiming for headshots and adjusts to the observed dodge. (00:45-end)
- This is a boss-AI-dependent speedrun strategy, not a guaranteed fixed damage combo. Reproducibility requires tracking the Brute state and response.

### 16. zweek's fragboost collection

[Watch](https://youtu.be/pI4gFVncSZc) - 11:10. Chapters: BT-7274; Blood & Rust; Abyss 1; Abyss 2; Abyss 3; Effect & Cause 1; Effect & Cause 2; Beacon 2; The Ark.

- This is a level-by-level catalogue of fragboost applications, extending the general planning ideas in the damage-boost guide. The narration emphasizes setup route, grenade timing, launch trajectory, and what movement follows the boost.
- In the BT section, the captions describe a no-lurch cylinder/disembark boost and lining up a route from pipes toward the cylinder. Later sections cover different levels, walls, holes, flame traps, and transitions; the caption track is heavily repetitive, so the exact spatial setups should be learned from the video itself rather than reconstructed from these notes. (00:10-02:47)
- A recurring control lesson is to choose the exit trajectory before the explosion. Some boosts leave little air control, so the approach needs to establish the right line; others require a wallkick or tapstrafe immediately afterward. (05:30-10:30)
- Use this as a route index, not a universal recipe: grenade placement and timing depend on the exact build, movement speed, health, and intended follow-up.

### 17. Come speedrun Titanfall 2 in 2020

[Watch](https://youtu.be/kg7VXkKg0qo) - 0:19. A short humorous invitation. Its captions list contemporary movement-tech terms and make the joke that mouse and keyboard had become preferable to controller for the techniques shown; it is not a substantive guide or a current input-device comparison.

## Greyline application

The useful transfer is methodological:

1. Instrument velocity before/after contact, wall attachment, jump, boost, and landing separately.
2. Record the input device, frame timing, and movement state alongside the position and speed.
3. Vary one thing at a time; compare successful and failed attempts instead of tuning only to a good run.
4. Treat moving-platform momentum, input buffering, and accidental state resets as explicit design decisions.
5. Keep Greyline's own units, speed caps, course gaps, and intended feel. None of the Titanfall, Half-Life, Mirror's Edge, Quake, or Source constants are safe to transplant directly.
