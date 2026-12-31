# Schoolboy mascot design spec

Prepared by Claude, 31 December 2026

## Character

A clean, gentle, friendly school boy in a soft 3D cartoon style. He has a large head, short neat hair with a small fringe, round eyes, a small smile and no cheek marks. He should feel calm, helpful and encouraging. His name is still to be chosen.

## Colours

| Part | Hex |
|---|---|
| Skin | #F0BD94 |
| Hair and eyebrows | #2D1F1A |
| Eyes and mouth | #241A17 |
| Shirt, collar, socks | #FAFCFF |
| Shorts, blazer-blue trim, bag pocket | #29446B |
| Tie | #C2414B |
| Backpack and straps | #3F8F7A |
| Shoes | #1D2026 |
| Ground disc | #A9CFA0 |
| Page background, light / dark | #DCEBF2 / #18242F |

## Proportions

Units are 3D scene units. Total height is about 2.7, a little under three heads tall.

| Part | Size and position |
|---|---|
| Head | Sphere, radius 0.46, centre at height 2.2 |
| Hair | Cap of radius 0.485, tilted back, with four fringe tufts |
| Torso | Tapered cylinder, 0.75 tall, radius 0.30 top and 0.38 bottom |
| Arms | Pivot at height 1.65; short white sleeve, bare forearm, round hand |
| Legs | Pivot at height 0.95; navy shorts, white socks, rounded shoes |
| Backpack | 0.48 wide, 0.55 tall, 0.22 deep, with a front pocket |

## Materials and lighting

All surfaces are matte (roughness 0.75), with no textures. A soft sky light (strength 0.8) fills the scene, and one warm light (#FFF1DD, strength 0.55) from the front right casts shadows.

## Movements

| Pose | Motion | Suggested website use |
|---|---|---|
| Stand | Gentle breathing bob, slight head tilt, blink about every 3.6 seconds | Default state |
| Wave | Right side of the screen arm raised and swinging | Welcome message, contact button |
| Walk | Arms and legs swing in opposite pairs | Loading or page changes |
| Jump | Hops with both arms rising | Success, such as a sent form |

Visitors can drag to turn him 360 degrees, pinch or scroll to zoom, use the arrow keys to rotate, and switch on auto-rotate.

## Putting him on your website

1. Use the single HTML file as its own page, for example `mascot.html`, on your web host.
2. Show it inside your page with an iframe, about 360 px wide and 520 px tall.
3. For a small corner mascot, remove the heading, instructions and buttons, and turn off scroll zoom so the page still scrolls normally.

It uses the three.js library (version r128) loaded from cdnjs, so visitors need an internet connection.

## Usage guidelines

- Keep his colours and proportions the same everywhere.
- Leave clear space around him and do not cover text or buttons.
- Show one movement at a time, and keep him still for visitors who prefer reduced motion. The current file does not yet do this.
- Add a short text description for screen readers and a still image as a fallback. Both still need to be made.
