# Barangay Lights

**Game Development project · Dustin Clarence Costo · BSIT401B · STI College Legazpi**

A typhoon knocked out the power in the barangay. You are **Ayo**, a young volunteer lineman. Fix the power posts **in order** before the next storm arrives, carry the right tools, and watch out for live wires.

## Play in the browser
- Website: open `index.html` on this repository's GitHub Pages site
- Milestone 1 (Week 15): `play.html?m=1`
- Milestone 2 (Week 16): `play.html?m=2`
- Milestone 3 (07 TP1, Final): `play.html?m=3`
- Bonus – Endless Mode: `play.html?m=4` (levels generated forever, high score, replay any level)

## Controls
| Action | Keyboard | Touch |
|---|---|---|
| Move | WASD / Arrow keys | On-screen pad |
| Fix a post | E | E button |
| After a level | N next · R replay · M menu | On-screen buttons |

## Rules
- Posts must be fixed in order (1, 2, 3…).
- Each post needs a **Fuse** or a **Wire**; you can carry up to **2 tools**.
- Touching a live wire costs a heart (3 hearts, 1.5 s safety time after a hit).
- Every street has a storm timer: 120 s, 110 s, 100 s.

## Milestones
| Milestone | Version | Content |
|---|---|---|
| Week 15 | v0.1 | Street 1 – Purok Uno (3 posts), timer, win/lose |
| Week 16 | v0.2 | + Street 2 – Purok Dos (4 posts), Fuse/Wire tools, live wires, hearts |
| 07 TP1 Final | v1.0 | + Main menu, Street 3 – Barangay Hall (5 posts), coins, street lamps on win |
| Bonus | Endless | Infinite generated levels that get harder, run score and high score, level select with saved best scores |

## Project files
- `BarangayLights_Unity_Source.zip`: the Unity project source (C# scripts in `Assets/Scripts`, scene builder `Assets/Editor/BLBuilder.cs`, scenes, project settings) and the automated playtest logs of the three Windows builds.
- `index.html`, `play.html`, `style.css`, `game.js`: the browser version (HTML, CSS, JavaScript, Canvas API). It uses the same level data and rules as the Unity scripts.
