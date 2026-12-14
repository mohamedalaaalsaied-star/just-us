# لعبتنا: game-module API

The app is static files. Two phones join one **room** (5-letter code or `#r-CODE` link) and everything a game writes is synced to both phones in real time.

## File layout and owners

| Path | What | Owner |
|---|---|---|
| `index.html` | shell markup, script order | core thread |
| `css/base.css` | design tokens, shared components, animations | core thread |
| `js/core.js` | `window.UI`: helpers, sound, toast, modal, confetti, reactions | core thread |
| `js/net.js` | `window.Net`: rooms, presence, shared state, events, images | core thread |
| `js/app.js` | `window.Game`: lobby, menu, synced navigation, registry, `ctx` | core thread |
| `games/<id>.js` | ONE mini-game each; only calls `Game.register` | one thread per game |
| `content/*.json` | all game text | content thread |
| `legacy/offline.html` | old single-phone version, reference only | nobody |

Game files: `know.js` (content `who-knows`), `wheel.js` (`wheel`), `memory.js` (`memories`), `treasure.js` (`treasure-hunt`), `wyr.js` (`would-you-rather`, finished, use it as the example).

A game thread edits **only its own `games/<id>.js`**. Need something in core? Ask the core thread; don't patch core files.

## Registering a game

```js
Game.register({
  id: 'wyr',                 // must match the file name
  order: 5,                  // menu position
  title: 'لو خيّروك', desc: 'one line for the menu card',
  colors: ['#12b886', '#0b7285'],   // menu card gradient
  icon: '<svg viewBox="0 0 48 48">…</svg>',  // white line icon
  content: 'would-you-rather',      // loads content/<name>.json into ctx.content (null if missing)
  css: `.wy-q{…}`,           // injected once; prefix every class with your own 2-3 letters
  mount(ctx) { … },          // called when the game opens on this phone
  unmount(ctx) { … }         // optional; listeners made through ctx are removed for you
});
```

Opening/closing is synced: tapping a menu card opens the game on both phones; the back arrow (or `ctx.exit()`) returns both to the menu. `mount` runs on each phone separately and must render from the shared state, because the other phone may already be mid-game (or may join late, or reload).

## ctx

| Member | Meaning |
|---|---|
| `ctx.el` | your container. Render into it (innerHTML is fine; escape with `ctx.ui.esc`). |
| `ctx.me`, `ctx.other` | seats, `0` or `1`. Seat 0 created the room. |
| `ctx.isHost` | `me === 0`. Use when exactly one phone must do something (e.g. deal cards). |
| `ctx.name(i)`, `ctx.color(i)`, `ctx.online(i)` | display name, CSS colour (`var(--p0)`/`var(--p1)`), connected now |
| `ctx.isMale(i)`, `ctx.g(str, i)` | resolve content's `{male\|female}` tokens for seat `i` |
| `ctx.state` | current shared state of this game: plain object of keys → values |
| `ctx.set({k: v, …})` | write keys. **Last writer wins per key**; one `set` call arrives atomically on the other phone. `null` deletes a key. |
| `ctx.reset({…})` | delete every key, then set these (new round / play again) |
| `ctx.watch(fn)` | `fn(state, changedKeys, fromMe)`; called once immediately, then on every change from either phone. Render here. |
| `ctx.emit(type, data)` / `ctx.on(type, fn)` | one-off moments (`fn(data, {from, mine})`), not stored, fired on both phones including the sender. Use for animation triggers (e.g. wheel spin with a seed). Late joiners never see them, so put results in state too. |
| `ctx.onPresence(fn)` | `fn([online0, online1])` when either phone connects/disconnects |
| `ctx.assets.put(dataUrl)` → id / `ctx.assets.get(id)` → Promise<dataUrl> | share an image. Shrink first: `await ctx.ui.shrink(file, 520)` keeps it ~40 KB. Store the id in state. |
| `ctx.local.get(k, d)` / `ctx.local.set(k, v)` | this phone only (secrets, drafts) |
| `ctx.rand(seed)` | seeded RNG: same seed → same numbers on both phones. Put the seed in state. |
| `ctx.content` | parsed JSON or `null`. Always have a tiny built-in fallback. |
| `ctx.setTitle(t)`, `ctx.exit()` | header title; back to menu for both |
| `ctx.ui` | `esc, rnd, shuffle, seeded, norm, sfx.{tap,tick,good,bad,win,flip,pop,ping}, toast, modal(html,[{t,c,f,keep}]), closeModal, confetti(n,x,y), heart(color), scoreBar([a,b],activeSeat,[n0,n1]), shrink, copy` |

## Rules that keep two phones in step

1. **Each seat writes its own keys** for anything both players do at the same time: `pick0`/`pick1`, `answer0`/`answer1`. Never have both phones write the same key at the same moment.
2. Shared turn data (`phase`, `round`, `turn`, `deck`) is written by whoever's action moves the game on. If both might press "next", compute the new value from the current one (`if (ctx.state.i !== shownIndex) return`) so a double press is harmless.
3. Render only from `ctx.state` inside `ctx.watch`. Don't keep game truth in local variables.
4. Hidden choices: the other phone does receive your pick in state; just don't show it until both have picked.
5. Play sounds/confetti once per event: remember the last round you celebrated in a local variable.
6. Randomness both phones must agree on (shuffles, wheel result): one phone draws it and writes the result (or a seed) to state.
7. Keep state small (under ~50 KB total, images only through `ctx.assets`).
8. Mobile first: 360px wide, 44px tap targets, Arabic RTL, use `.btn`, `.card`, `.chip`, `.opt`, `.flipc`, `.sb` from `css/base.css`.

## Testing without phones

Serve the folder (`python3 -m http.server`) and open two tabs on one computer:
`/?net=local` and `/?net=local&p=2#r-CODE`. `net=local` syncs tabs through the browser instead of the internet; `p=2` gives the second tab its own name and seat. Without `net=local` the game uses two public MQTT brokers (EMQX and HiveMQ) at the same time.
