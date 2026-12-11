<p align="center">
  <img src="app/src/main/res/mipmap-xxxhdpi/ic_launcher.png" width="128" height="128" alt="Neon Breaker Icon">
</p>

<h1 align="center">Neon Breaker</h1>
<p align="center">Classic Breakout / Arkanoid - retro + modern neon arcade.<br>Built entirely in Termux on Android. No PC. No Android Studio.</p>

<p align="center">
  <a href="https://github.com/ZukiruGraphic/NeonBreaker/releases/tag/v1.2.1"><img src="https://img.shields.io/badge/Download-v1.2.1-cba6f7?style=for-the-badge" alt="Download v1.2.1"></a>
  <img src="https://img.shields.io/badge/Built_in-Termux-89b4fa?style=for-the-badge" alt="Built in Termux">
  <img src="https://img.shields.io/badge/Theme-Catppuccin_Mocha-f5c2e7?style=for-the-badge" alt="Catppuccin Mocha">
</p>

---

## Download

> **v1.2.1 - [NeonBreaker-Release.apk](https://github.com/ZukiruGraphic/NeonBreaker/releases/tag/v1.2.1)**
>
> Download, Install, Play. Signed release APK, 2.0 MB.

---

## How to Play

- **Move:** Drag anywhere on screen - paddle follows your finger by delta, not teleport. Slow drag = precise, fast flick = accelerated.
- **Break:** Bounce the ball, break all bricks to clear the level.
- **Power-ups:** Drop from bricks - M Multi-ball (3-ball icon), W Wide paddle (arrows), + Extra life (heart), S Slow ball (clock), D Shield (10s - bounces missed balls and auto-collects missed capsules).
- **Boss:** Every 5 levels (Lv 5, 10, 15...). Big HP bar, must kill it + all bricks to clear.
- **Pause:** Tap pause top-right, or it auto-pauses when you switch apps. Resume continues exact ball / brick / score position.
- **Goal:** High score run. Every run resets to Lv 1 - high score is the progress.

## Difficulty Curve - Progressive, No Jumps

| Level | Rows | Layout | Top Brick HP | Ball Speed | Boss |
|---|---|---|---|---|---|
| 1 | 5 | Full | 1 | 1.00x | - |
| 2 | 5 | Full | 2 | 1.08x | - |
| 3 | 6 | Checker holes | 3 | 1.16x | - |
| 4 | 6 | Pyramid | 4 | 1.24x | - |
| 5 | 7 | Stripes | 5 | 1.32x | 10 HP |
| 6-9 | 7-9 | Diamond / Full / Checker | 5 (capped) | +0.08 / level | - |
| 10 | 9 | Fortress | 5 | 1.72x | 15 HP |
| 15 | 9 | Max | 5 | 2.12x (max) | 20 HP |

- **Brick HP:** min(level, 5) - Lv1 all 1 HP, Lv5 top row 5 HP, then caps at 5.
- **Layout:** Expands every 2 levels (more rows), pattern cycles: Full, Checker, Pyramid, Stripes, Diamond.
- **Speed:** Smooth 1 + (level-1) * 0.08, capped at Lv15. No sudden jump at 5 / 10 / 15 - those are just boss milestones.
- **Boss HP:** 10 + (bossNumber-1) * 5 - Lv5=10, Lv10=15, Lv15=20.

---

## How This App Was Made

### Environment - All Termux

No PC, no Android Studio. Everything in Termux on Android:

- **Termux** + zsh + custom prompt / fetch.sh (Zukiru)
- **Gradle 9.9.3**, **Android SDK Platform 34**, **Build-Tools 34.0.0**, **NDK 25.2.9519653** (installed, but NDK ended up unused - game is JS + Java)
- **Java 17**, **Python 3** for patching / icon generation
- **Pillow** for icon generation
- Project at ~/neon-breaker, package com.reygames.neon

### Stack

- **Game engine:** Vanilla JavaScript on canvas - no engine, no framework. Custom loop, collision, particles, trail, shake, sound via WebAudio.
- **Shell:** Java MainActivity + WebView. Java handles what WebView can't do reliably:
    - High score saved in SharedPreferences via JavascriptInterface (Game.saveHigh / Game.getHigh) - localStorage on file:// wiped on reopen, so this was the fix.
    - Locked portrait orientation, config-change handling so game state survives rotation.
    - Fullscreen, no title bar.
- **Theme:** Catppuccin Mocha - #1e1e2e background, #cba6f7 / #f5c2e7 / #94e2d5 / #fab387 / #a6e3a1 / #89b4fa neon palette.
- **Icons:** JetBrainsMono Nerd Font - bundled JetBrainsMonoNerd.ttf from ~/.termux/font.ttf (same font used in Termux for eza icons). Play U+F04B, Pause U+F04C, Restart U+F01E - BMP codepoints only, because 5-digit Nerd codepoints (F040A etc.) split in WebView.
- **Icon:** Generated with Pillow - neon bricks + paddle + ball on Catppuccin background, copied to mipmap-xxxhdpi.
- **Signing:** Release keystore mykey.keystore, alias neon (not committed - .gitignore).

### Workflow

All patches via python3 heredocs writing files directly - no manual editing in nano, no && chains. Build + repack in separate blocks. Every fix was a clean rewrite or targeted patch, never patch-on-patch.


## Progress - From Laggy Demo to v1.2.1

### v0.1 - First Demo
- Basic Breakout: paddle, ball, bricks, score.
- Bug: Lagged badly. Fixed with sprite pre-rendering, particle caps, trail limit, dt clamp.

### v0.2 - Features
- Sound (WebAudio blips), power-ups (Multi / Wide / +Life / Slow), title / game over / high score.
- Bug: Start button did nothing, score counted in menu. Fixed state machine (menu / playing / levelclear / gameover).

### v0.3 - Levels + Boss
- Levels, boss, brick durability.
- Bugs:
    - Lv1 had 3 HP bricks - fixed: Lv1 all 1 HP.
    - Next Level reset to Lv1 - root cause: setTimeout(100ms) hack restored normalStart() before click. Fixed with single startGame() that checks state levelclear - init(false) continue vs init(true) fresh.
    - High score wiped on reopen - localStorage on file:// unreliable. Fixed via Java SharedPreferences bridge.
    - Level missing / empty canvas - stacked patches corrupted init(). Fixed with full clean rewrite of game.js.

### v0.4 - Controls + Physics
- Bug: Can't move paddle below game screen. Fixed: touch listeners on document, not just canvas - drag anywhere.
- Bug: Ball stuck in corner, bouncing horizontally forever. Fixed: anti-stuck - min |vy| >= 1.8, min |vx| >= 0.8, corner escape pushes ball out diagonally, clamp inside walls.
- Bug: Paddle teleported to first touch. Fixed: relative drag - first touch only locks offset, paddle moves by delta, not absolute position.
- Bug: Pause button on title screen, resume reset the run. Fixed: pause button hidden on menu / game over / level clear, RESUME calls togglePause(), not startGame().

### v0.5 - Progression Rework
- Before: Layout same every level, HP capped at Lv3, boss every level, speed capped at Lv3.
- After: Layout expands + pattern changes every level, HP min(level, 5), boss only every 5 levels, speed smooth +0.08 / level to Lv15 max. Lv10 boss feels fast + hard - intentional.

### v0.6 - Pause + Sensitivity
- Pause button moved below lives, icon-only.
- Paddle sensitivity 1.35x base + swipe acceleration up to ~2.2x on fast flicks.
- Auto-pause on visibilitychange - notification / switch apps doesn't kill a Lv10 run.

### v0.7 - Glyph Icons
- Bug: TAP TO START showed as box + A, PLAY AGAIN as box + 3.
- Root cause 1: JS \uF040A parses as \uF040 + A - 5-digit codes need braces.
- Root cause 2: Even with braces, WebView mangles supplementary-plane Nerd codes.
- Fix: Switched to BMP Font Awesome codes - Play \uF04B, Pause \uF04C, Restart \uF01E. Top-right fixed first, bottom button fixed by forcing style.fontFamily = Nerd inline in JS.

### v1.2 - Booster Icons + Shake Dim
- Replaced capsule letters with drawn icons: multi-ball (3 balls), wide paddle (outward arrows), extra life (heart), slow ball (clock), shield.
- Screen shake is stronger (9 on brick hits, 16 on boss hits) and also darkens the playfield slightly for extra impact, capped at 10% so it stays subtle.

### v1.1 - Rotation Lock + Shield Booster
- Locked game to portrait orientation + `configChanges` so rotating / resizing the screen no longer recreates the WebView and resets the run.
- New D shield booster (10s, same duration as W): a barrier below the paddle bounces balls that missed the paddle and automatically picks capsules that would otherwise fall past it.

### v1.0 - Release
- Custom Pillow icon to mipmap-xxxhdpi.
- Release keystore + signingConfigs.release in build.gradle.
- gradle assembleRelease - signed APK - 【entity-GitHub¦canonical_name=GitHub】 Release v1.0.
- Result: 1.91 MB, sha256:a544b2935ddadb...

---

## Build From Source

    git clone https://github.com/ZukiruGraphic/NeonBreaker.git
    cd NeonBreaker
    gradle assembleDebug
    gradle assembleRelease

Keystore is NOT in this repo. Create your own for release builds.

## Project Structure

    NeonBreaker/
    ├── app/
    │   ├── build.gradle
    │   ├── src/main/
    │   │   ├── AndroidManifest.xml
    │   │   ├── java/com/reygames/neon/MainActivity.java
    │   │   ├── assets/www/index.html, game.js
    │   │   ├── assets/www/fonts/JetBrainsMonoNerd.ttf
    │   │   └── res/mipmap-xxxhdpi/ic_launcher.png
    ├── build.gradle
    ├── settings.gradle
    └── README.md

## Credits

- Dev: ZukiruGraphic / Rey
- Made in: Termux on Android
- Palette: Catppuccin Mocha
- Font: JetBrainsMono Nerd Font
