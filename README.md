# Mega KharBal Deluxe

<p align="center">
  <a href="https://raw.githubusercontent.com/Jan-Sikusi/mega-kharbal-deluxe/main/Mega%20KharBal%20Deluxe/Mega%20KharBal%20Deluxe.bin"><img src="Mega%20KharBal%20Deluxe/Press%20Kit/Download.svg" width="392" alt="Download the ROM"></a><br>
  <small>Genesis / Mega Drive · 2 MiB .bin &middot; <a href="LICENSE">Code license</a> &middot; <a href="Mega%20KharBal%20Deluxe/Media%20license.md">Media license</a> &middot; <a href="Mega%20KharBal%20Deluxe/SGDK-LICENSE.txt">SGDK license</a></small>
</p>

![Mega KharBal Deluxe promotional banner](Mega%20KharBal%20Deluxe/Press%20Kit/Banner.png)

**Shared-screen car soccer for Genesis by Jan Sikusi.** Take on a bot in 1v1 or grab a second pad for 2v2. Drive up the wall, jump off the ceiling and boost into a shot before the ball drops.

[Watch a 1v1 goal](Mega%20KharBal%20Deluxe/Press%20Kit/1v1.mp4) · [Watch a 2v2 aerial challenge](Mega%20KharBal%20Deluxe/Press%20Kit/2v2.mp4) · [Browse the press kit](Mega%20KharBal%20Deluxe/Press%20Kit/)

## Play

Download [Mega KharBal Deluxe.bin](https://raw.githubusercontent.com/Jan-Sikusi/mega-kharbal-deluxe/main/Mega%20KharBal%20Deluxe/Mega%20KharBal%20Deluxe.bin) and open it in a Genesis emulator. Select standard three-button pads. Try **Training** for unlimited boost or **Tutorial** for guided practice.

The downloadable ROM was tested on a Hyperkin MegaRetroN HD using an EverDrive. See [Build from source](#build-from-source) to reproduce it.

## Screenshots

<p align="center">
  <img src="Mega%20KharBal%20Deluxe/Press%20Kit/Title.png" width="32%" alt="Title menu">
  <img src="Mega%20KharBal%20Deluxe/Press%20Kit/Kickoff.png" width="32%" alt="Cars lining up at kickoff">
  <img src="Mega%20KharBal%20Deluxe/Press%20Kit/Aerial.png" width="32%" alt="Aerial play above the pitch">
</p>

![Stadium skyline and midfield designs](Mega%20KharBal%20Deluxe/Press%20Kit/Stadiums.png)

## Controls and setup

### Title screen

Only pad 1 can use the title. Pad 2 does nothing there. The choices are **Play**, **Training**, and **Tutorial**. Start or A on Play opens the match cards. Left and right choose **1V1** or **2V2**, Start opens that match, and B returns to the title. Training and Tutorial start immediately.

The match screen is everything about this game: who plays, which goal each pad defends, team colors, how long you play, the stadium and the music. Left and right edit the highlighted row. Start or A kicks off. B returns to the cards. Both pads can edit this screen. Pad two starts on its paint row.

- **P2 Control** is BOT for solo or HUMAN for a second pad.
- **1v1** puts the two slots on opposing teams. Switching a team keeps the other side opposite.
- **2v2** fills the open slots with bots. For co-op, choose HUMAN and put both players on the same team. For versus, choose opposite sides. Choose BOT to play with three bots.
- **Team** is the goal you defend. Human cars have numbered markers. Bots have arrows.
- **Left Paint** and **Right Paint** color the entire team, including bots, markers and goal trim. The selector skips the opposing color.
- **Play To** is the length of this match: 5 minutes, or first to 1, 3, 5, 7 or 9 goals.
- **Rules** opens controls, drag, the ceiling cage and bot difficulty. Start, A or B returns to the match screen. Those same rows are on the pause menu. While paused, the length row is the NEXT match.

**Training** puts one car and a ball on the pitch with unlimited boost. Goals reset the kickoff without keeping score. Press Start, then A to reset early. Press Start, then B to return to the title.

### Match rules and mutators

Length is chosen on the match screen before kickoff. Drag, the cage and bot difficulty live under Rules, and on pause. Use Up and Down to select a row and Left and Right to change it. A length change made while paused applies to the next match or rematch.

- **5 MIN** is the default. The clock runs only during live play. Pauses, kickoff countdowns and goal celebrations stop the clock. A tied game at zero continues in sudden-death overtime.
- **1, 3, 5, 7 or 9 GOAL** replaces the clock with a target. The first team to reach it wins.
- At the final score, press Start to play again or B to return to the title. LEFT and RIGHT refer to the goals each team defends.

### Tutorial

Select TUTORIAL and press Start. Drive into the ball, jump, double jump, boost, climb under power and score at either end. After each success you have 90 frames (1.5 seconds at 60 Hz) to see the move play out before the next reset. The last goal stays on screen for the same interval. Prompts use your current button assignments. For the climb, jump, tap Up to raise the nose, then hold Boost. If you were holding Up at takeoff, release and press it again.

Press Start after completing the course to return to the title. During a lesson, pause and press A to retry or B to leave.

### Stadiums and music

On the match screen, use Left and Right on STADIUM and MUSIC. AUTO pairs each stadium with its score. Choose any track independently or select OFF for effects only. The arenas share dimensions and physics.

| Stadium | Visual theme | Original score |
| --- | --- | --- |
| Solar | Sunset, blue pitch and striped sun | Pulse, driving techno |
| Polar | Moonlit skyline, ice blue and green | Aether, melodic trance |
| Rave | Neon peaks, purple pitch and yellow bolt | Drift, syncopated phonk-inspired bass |

The soundtrack combines three YM2612 FM voices for the kick, bass and keys with three PSG tones and noise percussion. Each track has ten eight-bar sections. At 60 Hz, Pulse runs for 2 minutes 8 seconds, Aether for about 2 minutes 29 seconds and Drift for about 2 minutes 51 seconds. Music follows video timing and plays more slowly on 50 Hz systems. Game cues briefly borrow a PSG voice. The original arrangements and instruments are in `src/music.mjs`.

The audio driver uses the [YM2612 register reference](https://www.plutiedev.com/ym2612-registers) and [Z80 bus documentation](https://www.plutiedev.com/using-the-z80) as technical references.

Run `node src/preview.mjs` to write a stadium artwork comparison and three WAV listening copies to `build/`. The comparison shows separate skyline and midfield crops. The WAVs approximate the chip output from the same register data.

### Kickoff

Each match kickoff draws a new formation. Every car has an opponent exactly across the ball at the same distance. In 2v2, teammates approach from separate angles and different distances. Training and Tutorial keep a fixed start for repeatable drills.

Each match opens with **3, 2, 1, START** and repeats the countdown after every goal. Hold your direction and boost during the count to launch on START. Bots wait 15 frames on Easy, 10 on Medium and 5 on Hard before reacting. Training skips the countdown.

### Bot difficulty

Open RULES on the match screen, or pause with Start. Select BOTS and press left or right. The shared setting applies to teammates and opponents until reset. Training stays solo.

- **Easy** checks the play every eight frames. It lines up shots, uses boost and recovers behind the ball, but gives you more time to change direction.
- **Medium** is the default. It reacts every four frames and anticipates moving passes farther ahead.
- **Hard** checks every two frames, looks farther ahead, spends boost more aggressively and challenges higher lobs.

In 2v2 a supporting bot covers its own side and steps forward to intercept. Bots use the same speed limits and fuel as human drivers.

### Ball drag

Open RULES on the match screen, or pause with Start. Highlight DRAG and use left or right to select OFF, LOW, MED (default) or HIGH. Every setting starts shots at full speed. Drag slows the ball as it rolls, including after rebounds. OFF allows indefinite rolling. Airborne shots keep their horizontal speed until landing. Changes take effect on resume and carry across matches and Training until reset.

### Driving

| Default | On the ground | In the air |
| --- | --- | --- |
| D-pad | Steer and accelerate. Release to coast. | Up/down pitch the nose. Left/right yaw relative to the current heading. |
| A | Jump | Tap again for a double jump, or hold a direction and tap to dodge. |
| B | Boost | Apply thrust. Release on the turf to recharge. |
| C (Skill) | Hold to powerslide while steering. | Hold with left/right to roll instead of yaw. |
| Start | Pause or resume | Pause or resume |

At 60 Hz a straight end-to-end run from rest takes 7.37 seconds normally or 4.55 seconds with continuous boost in Training. A match tank lasts 138 frames (2.30 seconds), enough to travel from your goal line to about midfield. Players and bots refill an empty tank in 46 frames on the turf. Boost stays spent in flight and on walls or the ceiling. Training keeps unlimited boost.

**Try a powerslide.** Build speed to the right, then hold C and press up. The nose turns while the car slides right. Release C to regain traction, or boost to break out in the new direction.

**Try an aerial.** Jump with A. Once airborne, tap Up to raise the nose by 25 degrees. Hold longer for 50 degrees. Boost with B. Tap Down to reduce the angle or point into a dive. The car keeps its pitch until you adjust it or land. Nose-up shots loft the ball and nose-down shots drive it toward the turf.

**Try a flick.** Drive straight at the ball without boosting. Tap Jump just before your bumper reaches it. When the ball starts rolling up the nose, release Jump and tap it again while holding your shot direction. The car uses its aerial dodge to snap the ball forward and up. Try about a tenth of a second between taps. If the first hit sends the ball away, try jumping a little later. If you hit the ball on the ground, jump earlier.

**Bank and dodge.** Hold C and tap left or right to bank a quarter turn. Sideways boost pushes across your heading. Inverted boost pushes down. Release the D-pad to hold your orientation. Landing aligns the wheels with the driving surface. Each flight allows one extra jump or dodge.

### Wall and ceiling driving

Drive toward any wall and keep holding that direction. The car climbs and continues across the ceiling upside down. Release the direction to return to normal screen-relative steering. Drive into another wall to descend. Press A to jump away from a wall or the ceiling. Release drive and boost to drop from a wall or the ceiling after six frames. A short steering correction can preserve grip. Dropping keeps your remaining horizontal momentum and aerial jump. Manual mode still requires throttle.

You can also land on the ceiling from free flight. Jump, hold Up and B to climb, then release boost and roll halfway around with C and Left or Right as the roof warning appears. Meet the roof wheels first. Both routes use the same ceiling controls.

### Reading your flight

Keep holding your driving direction through takeoff to preserve the heading. Release or change that direction to start steering in the air. Level boost settles into horizontal flight. Pitch up or down for a steady climb or dive. Releasing boost lets the car coast forward as gravity takes over.

Each driver has one team-colored boost gauge. P1 is on the left and P2 on the right. The ring marks the turf directly below a flying car. In close view, one, two or three chevrons point to the ring as you climb past 30, 80 and 152 units. Colored trails trace recent flight, and boost leaves fading smoke.

An amber roof symbol appears within 24 units of the ceiling or when the current climb rate would reach it within 12 frames. A flashing white mark signals contact. An upright impact bounces you away. Jump for an immediate release or stop driving to drop.

### Arena cage

Open RULES on the match screen or pause and change CAGE with left or right. ON draws a light mesh over the arena and sky, with a short team-colored rail at the wheels of a car driving on the ceiling. OFF is the default. Both settings show the wall mesh, posts and rails. OFF hides only the ceiling mesh and its contact marker. Both settings use identical physics.

### Controls menu

Open RULES on the match screen or press Start during play. Each player uses their own D-pad. Up and down select a row. Left and right swap a button with the previous or next action. On MODE they toggle between AUTO and MAN. Press Start again to return. During a match, player one can also press B while paused to return to the title or A to restart the kickoff without changing the score.

- **AUTO** is the default. The D-pad drives and Skill powerslides.
- **MAN** uses the D-pad to aim and Skill to accelerate on the ground. This replaces the powerslide. Air-roll works in either mode.

Assignments and modes persist across matches until reset.

## Physics and graphics

For a launcher in Training, hold boost into a grounded ball. To follow a chip, drive toward the ball without boost, jump just before the first hit, then hold boost to catch it in the air. White dots mark the ball height and chevrons mark the car height. Descending onto an airborne ball drives it down.

Jump directly beneath a falling ball to pop it skyward. Rising faster gives it more lift. Carry forward speed into the jump for an angled lob, or catch its lower edge with the bumper to chip it. Drive through the side of a shot to redirect it. Hard hits slow the striker, and a fast incoming ball can push a car back. Cars can bump each other. Watch the shadow when flying. Clear the ball by enough height and it passes underneath.

The game uses quarter-pixel velocities, diminishing bounces and separate gravity for the ball and cars. Average downward acceleration is 1/6 pixel per frame squared for the ball and 7/32 for an unpowered car. The drivable field spans 1,752 by 640 world pixels. Cars and the ball share a 252-unit ceiling. The camera compresses the upper part of a climb to keep the car and its shadow in view. Low shots carry up the walls. The rounded corners let cars slide along the curve and deflect the ball back into play. Both views show the goalposts and crossbar. Shots above the 108-unit crossbar rebound from the end wall. The larger ball has a wider contact area and more vertical reach. Contacts use axis-aligned boxes with a height check and a 3 to 1 car-to-ball mass ratio. This is an arcade approximation. Heading changes immediately. Pitch and roll change thrust while the collision box stays axis-aligned. Pitch also changes the impulse on forward aerial strikes.

The camera scrolls horizontally and vertically. In solo play and Training it follows the driver, leading toward the ball. A white ring at the screen edge marks an offscreen ball. In local multiplayer the camera frames both human drivers and the ball, switching to an overview when they spread apart. The Genesis keeps a moving 64 by 32 tile section of the arena in video memory, updating just the rows and columns entering view. The ball and cars use four apparent sizes based on depth and altitude. Shadows stay directly below them and shrink as they rise. Inspired by [BX3D](https://www.bxfoundry.com/bx3d/), the build precomputes 896 views of a voxel car across eight headings, seven pitch angles, four rolls and four sizes. Each active car has a 128-byte graphics slot. A new pose streams from ROM only when the view changes. Both teams share the views with different palettes. The sunset, skyline and floodlights use a dedicated palette. Both field views share a library of repeated and mirrored tiles. There is no runtime polygon renderer.

## Build from source

Use Node.js 20 and [SGDK](https://github.com/Stephane-D/SGDK) 2.11 on Windows. From the project root, run

```powershell
node src/build.mjs "C:/path/to/sgdk" --verify
```

If the GDK environment variable points to SGDK, omit the path. The build writes `build/mega-kharbal-deluxe.bin`. The optional `--verify` flag compares every byte with the ROM linked above. Omit it when building changes.

SGDK handles startup, controllers, frame timing, video transfers and sound. The build links the generated 68000 gameplay routines at 0x20000 and reserves work RAM from 0xFF8000 through 0xFF9FFF for game state and frame data.

## Verification and scope

Run `node src/test.mjs` for the Node-only regression suite. It exercises the shared gameplay routines using a standalone test image in memory. It covers physics, controls, bots, kickoffs, match rules, tutorial progression and music data. Its simulated hardware checks apply to the test image. Verify the linked SGDK cartridge separately.

The SGDK cartridge passed title, match start and reset checks in Genesis Plus GX. Scripted 1v1 and 2v2 comparisons matched the reference game for 2,451 frames each, including a goal and the next kickoff.

This build supports two local controllers. Four human players, alternate car bodies and decals remain future work. Keep third-party game files, emulators and local build products out of Git.

## Licensing

[MIT](LICENSE) covers code and documentation. [CC BY 4.0](Mega%20KharBal%20Deluxe/Press%20Kit/Media%20license.md) covers original art, music and promotional media. Include both notices and the [SGDK license](Mega%20KharBal%20Deluxe/SGDK-LICENSE.txt) with ROM distributions. No trademark rights are granted.

## Promotional poster

<p align="center"><a href="Mega%20KharBal%20Deluxe/Press%20Kit/Poster.png"><img src="Mega%20KharBal%20Deluxe/Press%20Kit/Poster.png" width="480" alt="Mega KharBal Deluxe promotional poster"></a></p>
