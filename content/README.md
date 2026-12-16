# Content files

All game text lives here as JSON (UTF-8, Egyptian Arabic). The game code loads these with `fetch('content/<file>.json')`. Content only; no logic.

## Gender syntax `{male|female}`

Many strings contain `{A|B}`. Pick `A` when the **subject player is male** (Mohamed), `B` when female (his partner). Resolve with:

```js
const g = (s, isMale) => s.replace(/\{([^|{}]*)\|([^{}]*)\}/g, (_, m, f) => isMale ? m : f);
```

"Subject player" per file:
- **who-knows**: `topic` is written in 3rd person about the player being guessed (the answerer). Forfeits: the player doing the forfeit.
- **wheel**: the player whose turn it is. The other one is called حبيبك/حبيبتك in the text, already inside the tokens.
- **would-you-rather**: `prompt` uses the player viewing the screen; options are neutral.
- **treasure-hunt / memories**: no tokens (written by Mohamed to her).

## who-knows.json
```
{ version, questions: [ { id, topic, category, type: "choice"|"open", options?: [4 strings] } ],
  forfeits: [ { id, text } ] }
```
60 questions (50 choice, 10 open), 30 forfeits, all doable over phone/video.
- `choice`: answerer picks one of `options` secretly, guesser picks too, auto-scored. Shuffle option order per round if you like (same order for both players).
- `open`: answerer types, guesser types, the answerer judges ✔/✘.
- `category`: food, personality, dreams, fun, habits, us, people (for filters/icons).
- Display suggestion: `"<name>: " + topic + "؟"`.

## wheel.json
```
{ version, categories: [ { id, name, color, icon, items: [ { id, text } ] } ] }
```
3 categories × 25: `bold` (سؤال جريء), `fun` (تحدي مضحك), `romantic` (مهمة رومانسية). Spin picks a category segment, then a random unused item. User-added dares (existing "+" button) can be a 4th category stored in local/room state.

## would-you-rather.json
```
{ version, prompt, tags: { fun, romantic, deep }, questions: [ { id, tag, a, b } ] }
```
60 pairs (20 per tag). Both players choose `a` or `b`; match = same letter.

## treasure-hunt.json  (v2: editor hints, each player builds a hunt for the other)
```
{ version, editor: { title, subtitle, min_stages, max_stages }, intro_default: { title, text },
  stage_suggestions: [ { id, title, ask_author, riddle, success } ],
  final_types: { message, photo, invite }, final_default: { title, invite_button } }
```
- Tokens `{male|female}` here use the AUTHOR's gender (text is addressed to the partner).
- The author picks stages from `stage_suggestions` (or `custom`), may edit `riddle`, and types `answer`, extra `accept` answers, and a `hint`. `ask_author` is shown only to the author.
- Suggested saved shape in room state: `hunts[authorId] = { intro, stages: [ { riddle, answer, accept: [], hint, success } ], final: { type, title, message, photo, invite: { what, where, when } } }`. The partner plays `hunts[otherId]`; the author never sees their own answers revealed in play.
- Answer check: normalize both sides (trim, lowercase, remove spaces/tashkeel, unify أإآ→ا, ة→ه, ى→ي). Show `hint` after 2 wrong tries.

## memories.json  (v2: editor hints, both players add memories)
```
{ version, editor: { title, subtitle, min_pairs, max_pairs, per_player_max },
  title_suggestions: [], message_placeholder, back_text, fallback_icons, win: { title, message } }
```
- Suggested saved shape: `memories: [ { id, by: playerId, photo, title, message, date? } ]`. Each memory = 2 identical cards; on match show title + message + who wrote it.
- Missing photo → `fallback_icons[i]`.
