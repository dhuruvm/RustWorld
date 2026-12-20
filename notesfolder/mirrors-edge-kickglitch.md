# Mirror's Edge kickglitch

Source: [The code behind Mirror's Edge's accidental double jump](https://www.youtube.com/watch?v=16MkStKYmJE) by zweek (11:15).

## Core sequence

The kickglitch begins while wallrunning: pressing attack triggers a wall kick, and a jump input at the very end of the kick animation can produce a mid-air jump. The narrated summary describes a one-frame jump opportunity at the animation's end. It allows a runner to cross gaps that ordinary intended movement would not reach. (00:38-01:30)

The trick depends on several separate rules working together: wallrun entry and contact, the kick animation's timing, a kick-specific velocity transform, and a jump/state transition that avoids the usual landing slowdown. It is not just a double-jump ability.

## The narrated kick transform

The video explains the kick as three operations:

1. Rotate the camera by about **32.96 degrees** over about **0.1 seconds**.
2. Apply the corresponding rotation to the player's velocity, in the direction determined by which side the player is wallrunning on.
3. Multiply the velocity vector by **1.2**, a 20% increase that also affects vertical velocity. (02:00-05:20)

Whether the player has physically touched the wall changes the effective direction: before contact, the kick rotates the original velocity; after contact, the game first redirects velocity to be parallel to the wall and then applies the kick rotation. This is why the observed outgoing angle can differ from a simple 33-degree turn relative to the approach. (04:00-05:00)

The jump following the kick also contributes. The video reports a 100-unit horizontal jump impulse (about 3.78 km/h in its conversion), with one jump into the wall and another after the kick. At the example starting speeds, the narrated total gain is about 13.3 km/h from 25 km/h, versus about 12.7 km/h from 22 km/h. The key scaling is that the 20% multiplier yields a larger absolute gain when the wallrun is faster. These units and conversions belong to Mirror's Edge and should not be carried over to another game. (05:00-06:20)

The game preserves speed when entering a wallrun by redirecting the velocity instead of discarding its component into the wall, unlike the usual collision response described in the video. A player can chain another wallrun and kickglitch after the mid-air jump, building speed until losing height or needing to touch the ground. (06:20-07:00)

## Direction and timing details

- A small amount of steering is possible by changing jump direction, but it trades away some of the speed contribution because the jump impulse is no longer aligned with the velocity.
- Sidestepping out of the kick can produce a larger direction change and is used as a safety adjustment when the default trajectory would miss a landing.
- The jump impulse is not applied when looking backward; the video attributes this to a direction threshold based on a dot product, with the exact threshold depending on speed. (06:20-07:40)

## Related state-transition techniques

- **Grounded kickglitch:** the left and right kick animations have different durations (reported as 49 and 45 frames). If the animation ends just before landing, the transition to walking enables a jump before ground friction is applied. The state transition resets vertical velocity and clamps horizontal velocity to normal running speed, so timing relative to landing is essential. (02:00, 07:40-08:25)
- **Speedy wallrun / speedy kickglitch:** a ledge "glide" moves the player toward a small ledge quickly before the ordinary jump. Entering a wallrun during this glide can preserve the glide speed; applying a kickglitch then multiplies that higher starting speed. The video calls out a particular Chapter 3 gap and notes that the timing is usually frame-perfect at normal speed; the in-game reaction-time ability makes it more forgiving. (08:25-09:35)
- **Fall-distance resets:** other animations that transition back to walking (including rolls and barbed-wire damage) can reset a fall-distance state. The runner can then safely fall farther than one uninterrupted fall would permit. (09:30-10:30)

## What makes the analysis useful

The video shows how to reason from state transitions and animation timing, not only from forces. A state change can reset a timer or velocity component; the reset can create a jump window, preserve a fall, or avoid friction. The same kind of inspection is useful when a movement outcome looks impossible under a simple "speed plus gravity" model.

## Greyline design takeaway

Greyline already has wallrun and wall-jump states, but its wall jump uses explicit bounded values rather than Mirror's Edge's rotation-and-multiplier sequence. If evaluating a more expressive wall kick, first decide whether the design goal is extra distance, sharper steering, or a more readable timing window. Measure those separately and retain an explicit speed limit; the Mirror's Edge multiplier and animation timings are not portable balance values.
