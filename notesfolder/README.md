# Movement video notes

These are original study notes on zweek's movement-analysis videos and speedrun history. They focus on how each game produces its movement behavior, what the explanations do and do not establish, and which questions could be tested in Greyline.

For notes covering the full public video listing, see [zweek channel notes](zweek-channel-notes.md).

## Videos

1. [Jumping off walls is really complicated, actually](https://www.youtube.com/watch?v=Vk_RaEgux2Q) - Titanfall 2 wallkicks, experimental measurements, a simplified model, and variants.
2. [The code behind Mirror's Edge's accidental double jump](https://www.youtube.com/watch?v=16MkStKYmJE) - Mirror's Edge kickglitches and related state-transition tricks.
3. [Okay, but how does airstrafing ACTUALLY work?](https://www.youtube.com/watch?v=gRqoXy-0d84) - Quake-family air acceleration, Source behavior, and comparisons with other FPS series.

Each video has its own notes file:

- [Titanfall 2 wallkicks](titanfall-2-wallkicks.md)
- [Mirror's Edge kickglitch](mirrors-edge-kickglitch.md)
- [Airstrafing](airstrafing.md)

## Shared ideas

- A movement trick is often an emergent result of several ordinary rules: collision response, acceleration, state transitions, input timing, and friction.
- A velocity *direction* change and a velocity *magnitude* change are different things. Decomposing velocity into components makes hidden gains and losses easier to see.
- Input is not necessarily a direct request to move in that direction. In Quake-derived air acceleration, input selects a direction for a limited acceleration vector; it does not replace the existing velocity.
- Small per-frame rules can produce very different movement when their caps, target speeds, or state transitions change.
- A mechanic can be intentionally limited or exploitable depending on the surrounding system. Landing friction, a speed cap, and jump timing matter as much as the air-control equation.

## Greyline connection

The current implementation in `../index.html` already has its own bounded movement model; the videos are useful as design references, not as evidence that their game-specific constants should be copied.

- Greyline uses immediate ground steering that preserves run speed, capped air acceleration (`accelA: 5.5`, `airWishCap: 2.6`), and a 17 m/s horizontal air-speed limit.
- Greyline's wallrun adds a small capped entry boost, then eases tangential speed toward 8.2 m/s. An axis-aligned contact constraint keeps the player just outside the wall face, while reduced gravity limits the drop. The wall jump retains tangential speed, adds up to 1.2 m/s along the wall from input and 4.2 m/s outward, and sets vertical speed to 8.4 m/s.
- The game permits repeated wall-jump chains, with a short wall cooldown. That makes wall-jump timing and speed retention especially useful things to measure in playtests.

If these notes lead to a Greyline experiment, change one variable at a time and measure the resulting speed and reachable distance. Preserve the existing speed cap and course-gap assumptions unless a deliberate design test says otherwise. Do not copy Titanfall or Mirror's Edge values directly: their units, collision rules, and state machines differ.

## Research method and limits

The notes were prepared from the available English captions and chapter information, then organized around the narrated mechanics and timestamps. No video files were downloaded. Captions are a useful transcript but can omit visual qualifications; the videos' graphs, animations, and on-screen code were not independently inspected here. Values attributed to the videos are therefore reported as the creator's measurements or explanations, not as independently reproduced engine facts.

The airstrafing video's explanation of modern Doom's implementation is explicitly a hypothesis by its creator, not a verified source-code finding. Titanfall 2's wallkick model is also described in the video as a simplified fit to collected data, not a complete reconstruction of all wall behavior.
