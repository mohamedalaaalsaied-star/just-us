# Just Us: game-module API

The app is static files. Two phones join one **room** (5-letter code or `#r-CODE` link) and everything a game writes is synced to both phones in real time.

## File layout and owners

| Path | What | Owner |
|---|---|---|
| `index.html` | shell markup, script order | core thread |
| `css/base.css` | design tokens, shared components, animations | core thread |
| `js/core.js` | `window.UI`: helpers, sound, toast, modal, confetti, reactions | core thread |
| `js/net.js` | `window.Net`: rooms, presence, shared state, events, images | core thread |
| `js/app.js` | `window.Game`: menu, synced navigation, registry, `ctx`, `Game.start` | core thread |
| `js/vault.js` | `window.Vault`: password login, the couple's encrypted data, photos, backup | dashboard thread |
| `js/admin.js` | `window.Admin`: login screens, home extras, memories/album, dashboard (لوحة التحكم) | dashboard thread |
| `css/admin.css` | styles for the above | dashboard thread |
| `js/us.js` + `css/us.css` | `window.Us`: home dashboard, question of the day, streak, moods, «تعالى العب», tour, install (PWA) | platform thread |
| `js/story.js` + `css/story.css` | `window.Story`: قصتنا timeline, letters, bucket list, hearts + coupons, badges, stats, result sheet + share picture | platform thread |
| `manifest.webmanifest`, `sw.js`, `icons/` | install as an app; service worker (network first for our files) | platform thread |
| `js/together.js` | `window.Together`: a player that plays/pauses/seeks on both phones at the same moment (YouTube, video link, or a file on each phone) | platform thread |
| `js/music.js` | `window.Music`: «نسمع سوا», songs playing in the background of the whole app (room scope `music`) + the small floating widget | platform thread |
| `games/quiz.js` | template for quizzes made in the dashboard (`Game.template('quiz', …)`) | dashboard thread |
| `games/<id>.js` | ONE mini-game each; only calls `Game.register` | one thread per game |
| `content/*.json` | all game text | content thread |
| `legacy/offline.html` | old single-phone version, reference only | nobody |

Game files: `know.js` (content `who-knows`), `wheel.js` (`wheel`), `memory.js` (`memories`), `treasure.js` (`treasure-hunt`), `wyr.js` (`would-you-rather`, finished, use it as the example), `draw.js` (`draw-words`, live drawing via events), `sent.js` (`sentences`), `ladder.js` (`ladder` cards), `lock.js` «القفل» (co-op lock, puzzle derived from a seed).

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
  unmount(ctx) { … },        // optional; listeners made through ctx are removed for you
  solo: false,               // optional; hide from «موبايل واحد» (races, live drawing, audio)
  soloTurn: 'turn'           // optional; turn-based games: state key holding the seat whose turn it is
});
```

### Show moments (shared helpers in `ctx.ui`)
`countdown(n)` big 3-2-1 (Promise) · `revealGate()` → `gate(key, rerender)`: false the first time (plays the countdown, then rerenders), true after; use it before showing both answers · `burst(el|{x,y}|null, n)` hearts fly out · `say(text, 'no'?)` one host line under the title · `line([...])` random pick · `scoreBar` counts a raised score up by itself · `sfx.good/bad/win` vibrate on Android and pulse the screen on iPhone (no web vibration there). Motion: `--t-fast/--t-mid/--t-slow` + `--spring`.

### One phone, two players («موبايل واحد»)

`Game.solo()` opens a picker; the chosen game runs in a room that lives only on this phone (`Net.solo`). Game scopes stay local, `p.*` scopes (hearts, story log, bucket list) and images go to the couple's real room. `ctx.me` is whoever holds the phone. Passing the phone (bottom bar) remounts the game for the other seat behind a curtain, so secrets stay hidden; with `soloTurn` the game passes by itself (no curtain) when that key changes. Nothing changes in a game: render from state for `ctx.me`, as always. Each mount gets a fresh host element, so timers left from a previous mount can't touch the new screen.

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
| `ctx.done({id, w, sc, pct, title, note, quiet, h})` | the round is over: logs it in قصتنا, adds hearts, shows the shared result sheet (with "share picture") once per phone. `id` must be the same on both phones (e.g. `'wyr.'+ctx.hash(s.qs)`); calling it again is harmless. `w` winner seat or -1, `sc` `[a,b]`, `pct` 0-100, `quiet:true` = hearts only, no sheet. |
| `ctx.cleanup(fn)` | run `fn` when the game closes (timers, window listeners) |
| `ctx.hash(x)` | short stable hash of any value, for result ids |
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
`/?net=local` and `/?net=local&p=2` (log in with the same password). `net=local` syncs tabs through the browser instead of the internet; `p=2` gives the second tab its own name and seat. Without `net=local` the game uses two public MQTT brokers (EMQX and HiveMQ) at the same time.

## Durable shared data (scopes `p.*`)

Room scopes whose name starts with `p.` are kept on every phone (localStorage) and put back on the brokers after a wipe, so they work as the couple's long-term shared memory. Same rules as game state: one key per item, each seat writes only its own keys when both may write at once.

| Scope | Keys |
|---|---|
| `p.daily` | `q.<day>` the fixed question `{id,q}`, `a.<day>.<seat>` an answer `{t,at}` |
| `p.mood` | `<seat>`: `{e, k, at}` (k = feeling key). «كلّمني» emits `app/callme`, the answer is `app/callok` |
| `p.act` | `<day>`: 1 when you opened a game together (streak) |
| `p.prefs` | `theme`: `rose`/`sky`/`gold`/`night`/`day` |
| `p.log` | `<resultId>`: one finished game (from `ctx.done`) |
| `p.letters` | `<id>`: `{by,to,t,open,at}`, `o.<id>`: opened at (receiver only) |
| `p.bucket` | `<id>`: `{t,by,at,done,doneBy}` |
| `p.coupons` | `b.<id>`: a bought coupon `{r,by,at,cost,t,e,used}` (buyer only) |
| `p.talk` | `f.<questionId>`: 1 = saved in «أسئلة نتكلم فيها» favourites |
| `p.meet` | `next`: `{d, t, by, at}` next time you meet, either may set it |
| `g.topics` | themed quizzes (games/topics.js, content/topics.json): `{phase, t, qs, seed, p0:{a,g}, p1:{a,g}}` |
| `p.notes` | `<id>`: popup message `{by,to,t,k,at}` (sender only), `s.<id>` seen at, `h.<id>` heart at (receiver only). Each sender keeps the last 40 |

Hearts are counted, never stored: results + 5 per day you both answered + 10 per dream done, minus coupons bought. Rewards on sale = dashboard «الجوايز» (`Vault.doc.rewards`) + built-in ones.

`<day>` = local `YYYY-MM-DD`. `Game.content(name)` loads `content/<name>.json` with the dashboard's additions merged (used for `daily`).

## Login, privacy and the dashboard

- There is no lobby any more. The first visitor makes the couple's space (names + a login password + an optional dashboard password). Both phones log in with the login password and pick who they are; they always land in the same room.
- `vault.js` derives a topic id and a wrapping key from the password (PBKDF2), so the password is never stored or sent. The couple's data (names, dates, memories, photos, notes, extra questions, custom quizzes) is AES-GCM encrypted on the phone before it reaches the brokers. Game rooms are encrypted with the same key (`Net.open({key})`), so the public brokers only ever see ciphertext.
- It is still a static site: anyone can load the page and the game code, but without the password they can't read or join anything. The dashboard password is a soft lock (whoever has the login password could get around it with developer tools).
- Optional `lock.json` (`{"vid": …}`, downloaded from the dashboard's الأمان tab) next to `index.html` hides "make a new space" and makes the login accept only that password.
- Dashboard content reaches games through `Game.hooks.content`: extra questions are merged into `who-knows`, `wheel`, `would-you-rather`, `daily`, `draw-words`, `sentences`, `ladder`; memories with photos become the memory game's pairs. Hidden games: `Game.hooks.hidden`.
- Local test: `?net=local` (first tab creates the space) and `?net=local&p=2` (second tab logs in with the same password).

## Playing together (`js/together.js`, `js/music.js`)

`Together.mount(ctx, hostEl, {kind:'song'|'video', onEnded, onUi})` draws a player with its own controls and keeps both phones on the same second. `tv.play({k:'yt', v:youtubeId, t})`, `{k:'url', v:link}` or `{k:'file', name, size, file}` (each phone picks the same file; only play/pause/position are shared). State keys in the caller's scope: `tv = {src, play, pos, at, n, by}` and `tv0`/`tv1` (what each phone is doing). Seat 1 measures its clock offset to seat 0 with `tvping`/`tvpong` events, and each phone re-seeks itself when it drifts more than 0.7 s. If a phone refuses to start sound by itself (iPhone), it shows «دوس ▶» and joins in step after one tap.

`Music` uses it in room scope `music`, outside any game, so a song keeps playing on the home screen and inside games. `Music.open()` shows the panel, `Music.pause()` pauses for both (the song game calls it before its own clip), `Music.film(on)` keeps the app's soft music quiet while «نتفرج سوا» plays. Phones pause web video when the screen locks or the app goes to the background, so «in the background» means while you move around the app.

## Look «ليل أنيق» (2026-12-19)
- `css/elegant.css` loads last: Tajawal font (Lalezar/Cairo are aliased to it), dark tokens, one card/button/chip style.
- `js/shell.js` (window.Shell): 4 fixed bottom tabs (home / games `#gamesv` / story / settings), games screen with category tabs and squares, home top card (together-since days, partner status, meet countdown, streak) and the mood bubbles in the sky hero: tapping my bubble opens `Shell.pickFeel()` (feelings + «كلّمني» popup); the home only shows a call banner when a call request is fresh.
- Daily answers can be voice: `{t:'🎤 رسالة صوتية', v:<asset id>, d:<seconds>}`; audio is stored with `room.putAsset`.
- `js/dates.js` (window.Dates) «مناسباتنا»: `d.dates[]` items may carry `by`, `kind` ('bd'|'us'|'fam'|'day'), `who` (seat, for bd/day) and `rem` (days before, e.g. [7,1,0]). Home shows the due reminder card and the next dates; a birthday's early reminders show only on the other phone. «ضيفها لتقويم الموبايل» downloads an .ics with alarms.
- Characters: `p.prefs.av<seat>` may be `ch:<pack>/<n>` → `chars/<pack>/<n>.svg` (packs toon/adv/line, 20 each, see chars/CREDITS.md), or a photo id.
- `ladder.js`: 7×9 board (63), ⭐ = roll again, 💔 = the other player picks a «حكم» (cards with k:'h').
- `js/care.js` (window.Care) «نهتم ببعض», screen `#care`: scopes `p.wish` (wish list, `res` hidden from the owner), `p.facts` ("<seat>.<key>"), `p.fri` ("<friday date>.<seat>": {a:[3]}), `p.peace` (make-up notes {by,f,w,n,rd,ok}), `p.love` (love-language scores {s:{w,t,g,a,p}}).
- `css/fun.css` + `Shell.fun(set)`: playful layer as body classes `fx-<group>-<value>` (hero sky/duo, tiles tint/pop, deco doodle/blobs, motion bouncy). Defaults sky/tint/base/blobs/bouncy; a phone can override in LS `fun`.

## Icons
- All UI and game icons come from one set: **Phosphor Icons, duotone weight** (MIT, license in `icons/PHOSPHOR-LICENSE.txt`). `js/icons.js` loads first and exposes `ic(name, extraClass)` → inline `<svg class="ic">` using `currentColor`, plus `window.IC` (name → paths).
- Game tiles use `icon: ic('<name>','gi')` (white on the colored square). Static icons in `index.html` are inlined at the same 256 viewBox.
- Colored icons: names listed in `IC_COL` (js/icons.js) get a colored duotone layer (class `cl`, `--icc`); game tiles (`gi`) and the bottom nav stay plain. Static settings icons set `class="ic cl" style="--icc:…"` by hand.
- To add an icon: copy the inner paths of `<name>-duotone.svg` from `@phosphor-icons/core` into the map in `js/icons.js`. Don't mix in other icon styles or emoji for UI chrome (emoji stay for feelings, reactions and user content).
