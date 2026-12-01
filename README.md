# Neon Salvage

A browser arcade shooter built for make.fun's **"Make the best arcade game"** bounty ($100 in USDC).

You pilot a salvage ship through a neon debris field: blast void mites, crack tumbling meteor rocks, and catch falling star shards to build your combo. Miss a shard and the combo resets. Survive the waves — each one spawns faster and angrier.

## How to play

Serve `game/` with any static server and open `game/index.html` in a desktop browser. No network needed, no build step.

- **Steer:** Arrow keys / A D, or move the mouse — the ship chases the pointer
- **Fire:** Space, or hold the mouse button
- **Pause:** P · **Mute:** M · **Restart:** R · **Start:** Enter or click

## Scoring

- Void mite: 50 × combo multiplier
- Meteor rock: 30 × combo multiplier (takes 2 hits)
- Star shard: 25 × combo multiplier — catching shards builds the combo; letting one fall breaks it
- Combo multiplier climbs every 8 chained kills or catches, up to ×5
- Power-ups drift down: **3×** triple shot (9s) and **S** shield (12s, absorbs one hit)

3 lives. Lose them all and the game ends with your final score. Your best score is kept in the browser.

## Screenshots

`screenshots/` holds three real renders of the game itself: the title screen, mid-gameplay with the score, lives and wave on screen, and the game-over screen with the final score. They were staged deterministically with `?shot=start|play|end&seed=1`.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`:

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Bounty: https://make.fun/bounty/best-arcade-game-20261201-2000

## Files

- `main.ts` — the hand-in program
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged
- `game/index.html` + `game/src/*.js` — the game (config, random, audio, input, world, render, shots, main)
- `screenshots/` — three real renders of the game
- `LICENSE` — MIT
