# Driftlight

A 3D glider game across seven worlds, each with its own look, motion and sound. No game over. Fly, gather sparks, run the lit course, meet the keeper, light the lantern.

Six lanterns, then the Still Point.

## Worlds

| World | Look | Motion |
|---|---|---|
| Paper Shallows | folded paper | stop-motion on eights |
| Marsh | glowing wetland | slow breathing |
| Glass Reach | refracting crystal | chromatic split |
| Salt Library | drawn lines | typewriter |
| Clockwork Dunes | brass | ticking twelves |
| Neon Canals | night city | flicker and glitch |
| Still Point | quiet | stillness |

## Controls

- Lean: A D or arrows. Climb and dive: W S.
- Space: gust. Shift: slow. C: camera. J: journal. M: sound. I: invert pitch.
- Touch: drag to steer, second finger gusts.

## Develop

```
npm install
npm run dev
npm test
npm run build
```

Three.js, TypeScript, Vite. Everything is procedural: terrain, props, sky, music. Progress is saved in the browser only.
