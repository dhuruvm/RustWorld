# Titanfall 2 wallkicks

Source: [Jumping off walls is really complicated, actually](https://www.youtube.com/watch?v=Vk_RaEgux2Q) by zweek (27:49).

## Core idea

The video treats a wallkick as an emergent movement pattern rather than one isolated "wallkick" function: a fast approach, wall collision, wallrun friction or acceleration, and the wall-jump impulse all affect the final speed. The speedrun-relevant result is a quick jump away from a wall that leaves the player faster than before contact. (00:30-01:40)

## How the investigation is built

The creator gathers in-game measurements rather than inferring the full behavior from a few successful runs. The recorded variables include incoming speed and angle, wall-contact frames, look direction, input direction, and the velocity change. First, the data is plotted to expose patterns; then parameters are isolated by varying one at a time. This matters because input direction can alter velocity and otherwise make a misleading correlation. (01:40-03:40, 09:00-11:40)

The useful analytical split is:

1. **Initial contact:** compare velocity just before contact with velocity on the next frame.
2. **Wallrun:** track speed change over the frames spent attached to the wall.
3. **Wall jump:** subtract the velocity on the final wallrun frame from the velocity after the jump.

This decomposition distinguishes collision loss from wall friction and from the jump's added impulse. It also shows why measuring only the final speed can hide the cause of a gain or loss.

## Contact and wallrun findings

- **Contact removes inward velocity.** The measured contact impulse points along the wall normal. Its size increases with both incoming speed and how directly the player is moving into the wall. Look direction and input direction do not independently explain the measured first-frame speed change in the tested setup. This resembles projecting velocity onto the wall surface: grazing contact preserves more of the original motion; a more direct impact loses more. (09:00-11:40, 16:20-17:30)
- **Wallrun speed has a target around 340 game units.** In the tested behavior, the wallrun moves speed toward this value: above it, speed is reduced; below it, speed is increased. For a speedrun wallkick, the video focuses on the speed-loss side of that behavior. (11:40-12:50)
- **Input is grouped by direction relative to the wall.** The narration identifies four broad input regions rather than a smooth response to every angle: forward input follows the expected wallrun curve toward the target speed; input away from the wall ends the wallrun; input into the wall or neutral input lets friction reduce speed toward zero; backward input slows the player and can eventually accelerate in the opposite direction. Looking vertically changes horizontal wallrun speed, but the creator sets that aside for the usual fast wallkick case. (12:50-14:40)
- **Wall friction is approximated as a frame-scaled decay.** The creator fits the observed curves with a rule in which the amount removed each frame shrinks with the speed difference, then multiplies by frame time so behavior is less tied to frame rate. The video presents this as a useful approximate model for the tested wallrun branch, not as a complete account of Titanfall's wall code. (17:30-19:10)

## Wall-jump impulse and the "perfect" case

The measured jump impulse can be understood as components relative to the wall:

- A persistent component of about **205 units away from the wall**.
- A component of up to about **75 units along the wall**, controlled by input direction.
- A directional component associated with input toward the wall, reaching about **172 units** in the fitted model; the model clips it to the relevant side and uses a squared directional term.

Neutral input produces the 205-unit outward component without the other directional contributions. The video constructs a simplified vector model from these measured components and compares its output to the original observations; the fit is close enough to explain the main behavior but has outliers. (14:40-16:20, 19:10-22:00)

For speed retention, the creator's ideal wallkick has:

1. An approach parallel to the wall (zero degrees from the wall tangent, or 90 degrees from the wall normal), minimizing contact loss.
2. A jump on the earliest available frame, so no wallrun friction is accumulated.
3. Input parallel to the wall, selecting the largest useful along-wall jump component.

These conditions maximize speed change for a given incoming speed, but they do **not** give a constant speed boost. The video estimates about 218 units of gain from zero starting speed, about 123 units at 340 units of starting speed, and a gain that approaches 75 units at very high speed. At zero speed the movement is not what the creator considers a practical speedrun wallkick. (21:00-23:40)

## Variants described

- **Crouch kick:** adds a 70-unit impulse away from the wall. Its speed benefit is larger at low speed and shrinks in relative effect as starting speed rises. (23:40-24:40)
- **Slope kick:** downward velocity meeting an upward-sloped wall can be redirected so that some vertical motion becomes useful horizontal/tangential motion. The initial collision projection explains the conversion; it is not simply a larger jump button impulse. (24:40-25:50)
- **Banana-peel kick:** a damage-boost state temporarily sets ground and wall friction to zero. The video reports the duration growing with boost impulse (about 150 units to begin the effect; about 320 units for roughly half a second), followed by friction returning over about another half-second. An immediate wallkick can therefore avoid much of the normal wallrun speed loss. These are game-specific observations. (25:50-26:50)

## Limits and things the video leaves open

The model is deliberately limited to the wall behavior that matters for this speedrun technique. It does not claim to reconstruct all wall acceleration, vertical impulses, camera behavior, or every outlier. The creator explicitly leaves several observed effects unexplained and points out that fully investigating them would require further reverse engineering. (16:20-17:00, 26:50-end)

## Greyline design takeaway

Greyline's wall attachment in `../index.html` projects incoming horizontal motion onto the wall tangent, applies a small 0.6 m/s capped entry boost, then eases toward an 8.2 m/s wallrun target. Each fixed step constrains the player just outside the axis-aligned wall face and reduces gravity while attached. The wall jump retains tangent speed, adds up to 1.2 m/s along the wall from input, 4.2 m/s outward, and 8.4 m/s vertically. This is a deliberately bounded model, not a port of Titanfall's units or fitted impulse curves. A useful Greyline test logs incoming angle, speed before and after attachment, wall offset, time on wall, and post-jump speed separately.
