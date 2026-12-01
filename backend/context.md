# Lost Clue Round 2 - Backend Context for UI Design

This document describes the game, every screen the app needs, and the exact API behind each screen.
It is written so it can be pasted into a design tool (for example ChatGPT) to generate UI designs.
The frontend is React + Vite (JavaScript) with Tailwind CSS. The backend is Node, Express and MongoDB.

---

## 1. What the event is

"Technical Treasure Hunt - Round 2" is a team-based, gamified assessment played on laptops at a tech fest.

- Each team logs in with a team name and an access code given by the organisers.
- A team plays six rounds in order. Each round is a different mini-game.
- Teams earn **points**. Points are a currency: between rounds a team can spend points to buy a **defence** that protects it from the next round's **attack** (a disruptive effect).
- A live **leaderboard** ranks teams by points.
- The server is the authority. The frontend only displays and sends input. Scores, timers, answers and the question order are all decided by the server. The correct answers are never sent to the browser.

Visual theme: mystery / treasure hunt / puzzle adventure. Fun, bold, readable on a projector and a laptop. Dark or warm "explorer" palette is welcome. The Turtle round has a storybook feel.

---

## 2. Users

| User | What they do |
|---|---|
| Team | Logs in, plays the six rounds, buys defences, watches the leaderboard |
| Admin | Logs in separately, creates teams (name, leader name, leader email, generated access code), sees the leaderboard |

---

## 3. The six rounds

Round IDs are MongoDB ids. The frontend gets them from `GET /rounds` (see section 7.2). Rounds are played in `roundNumber` order.

| # | Name | Game | Duration | Attack in this round | Questions per team |
|---|---|---|---|---|---|
| 1 | Credit Earning Round | Cat, Rock and Lion card game | 5 min | none | n/a |
| 2 | BODMAS Round | Maths expressions | 5 min | Multiple Submit | 25 in pool, shuffled per team, 5 easy first |
| 3 | Missing Letters Round | Type the complete word | 5 min | Time Penalty | 25 in pool, shuffled per team, 5 easy first |
| 4 | Turtle Family Round | Story with multiple-choice questions | 15 min | Blur | 10, fixed order |
| 5 | Sudoku Round | 4x4 Sudoku | 5 min | Blackout | 10 in pool, shuffled per team |
| 6 | Balloon Burst Round | Pump balloons for points | 2 min | Screen Shake | none (balloons dealt by server) |

Every round has a `duration` in seconds. A round ends when the timer reaches zero. The question pool is larger than any team can finish, so teams are never expected to answer everything.

### Round 1 - Cat, Rock and Lion (credit round)
- Three face-down cards are shown. The team picks one.
- Base card values: cat = +5, rock = 0, lion = -5. Stakes rise to ×2 from turn 10, ×3 from turn 20, and ×5 from turn 30.
- The first 3 turns are always three cats. Later hands have a 15% chance to pay out 0 points regardless of the picked card.
- After a pick, the server reveals **all three** cards of that turn (so the player sees what they missed), says how many points changed, and deals the next turn.
- A team's points never go below zero, and the round's gain never goes below zero.
- A **Stop / Keep my points** button asks for confirmation, then ends the round at any time.
- The risk tier and possible card values are shown before a pick. High risk tiers use restrained shake/pulse animations, disabled when reduced motion is preferred.
- Purpose: earn points to buy defences.

### Round 2 - BODMAS
- One expression at a time, e.g. `(8 + 4) * 3 - 10`. The answer is a whole number typed into an input.
- Correct answer: points awarded (10 easy, 15 mid), next question appears.
- Wrong answer: nothing happens, the question stays.

### Round 3 - Missing Letters
- One word at a time with one missing letter, e.g. `TURT_E`, plus a short hint ("A reptile that carries its shell on its back.").
- The answer is the complete word, e.g. `TURTLE` (case does not matter). Points: 5 for easy, 10 for mid.
- Correct: points, next word. Wrong: stays on the word.

### Round 4 - Turtle Family (story round)
- A story: Tara and Toby Turtle find an old box with a diary, half a map and a mysterious number sequence in their grandfather's storeroom. They must solve 10 challenges, in order, to open the treasure vault.
- Each question belongs to a **chapter** (Chapter 1 - The Family Diary, Chapter 2 - The Hidden Map, Chapter 3 - The Forest Crossing, Chapter 4 - The Final Vault) and has a **title**, a **prompt** and four options A, B, C, D.
- The story advances only when a question is answered correctly. The last question needs answers from earlier ones, so the UI should let the player see (or note) earlier questions and answers.
- Points per question: 10, 10, 10, 10, 15, 15, 15, 15, 20, 20.
- Duration is 15 minutes.

### Round 5 - Sudoku
- A 4x4 grid with some cells empty (value 0). Fill every empty cell with 1 to 4 so no row, column or 2x2 box repeats a number.
- The whole grid is submitted at once.

### Round 6 - Balloon Burst
- The server deals one balloon at a time: red, blue or green.
- Each click on the balloon pumps it and is worth 1 point. Each colour bursts on a fixed **burst click**: red on the 8th click, green on the 10th, blue on the 13th. A balloon never bursts by itself or by time. Clicks the server thinks are too fast for a person (over 8 per second) are trimmed.
- If the balloon reaches its burst click, it bursts and the points for that balloon are lost (0 banked). Clicking fewer times than the burst click banks one point per click.
- The **Next** button banks the clicks and brings the next balloon.
- The burst clicks are taught in the demo: the player picks one balloon at a time, clicks it until it bursts (burst image shown) and can try again. The click count is never shown, so the player counts and remembers it. Do not show a click counter or a timer on the balloon during the real round.

---

## 4. Attacks and defences

An **attack** is a disruptive effect that happens during rounds 2 to 6. A **defence** is bought with points before the round to weaken the attack. Defences come in three levels. Costs are provisional.

The round's attack is fixed per round (see the table above). The start-round response tells the frontend which attack is active and how to render it.

### Attack effects the frontend must render

| Attack | Round | What the player sees | Data used |
|---|---|---|---|
| Multiple Submit | BODMAS | Several submit buttons per question, only one is the real one | `attack.configuration.buttonCount`, optionally `decoyDelaySeconds` (decoys appear that many seconds late) |
| Time Penalty | Missing Letters | On marked questions a warning is shown: "For this question, if you make a mistake, you'll get negative time for your round." A wrong answer there removes seconds from the remaining time, once per question | `currentQuestion.isPenaltyQuestion`; after a wrong answer: `penaltyApplied`, `totalPenaltySeconds` |
| Blur | Turtle | The game area is blurred for a few seconds, several times | `attackSchedule` (start offsets) and `attack.configuration.duration` |
| Blackout | Sudoku | The game area goes black for a few seconds, several times | same as above |
| Screen Shake | Balloon | The game area shakes for a few seconds, several times | same as above |

For the timed attacks (Blur, Blackout, Screen Shake): `attackSchedule` is an array of **seconds since play started**. At each of those offsets the effect is on for `attack.configuration.duration` seconds, then off. The schedule is random per team and fixed once the round starts, so a refresh does not change it. It may be an empty array (a premium defence can remove the attack completely).

### Defence levels (seed data, provisional)

| Attack | Basic (5) | Advanced (10) | Premium (15) |
|---|---|---|---|
| Multiple Submit | Decoy buttons appear 5 s late | Only 2 buttons | Only 1 button |
| Time Penalty | Smaller penalty | Even smaller | No penalty |
| Blur / Blackout | First effect delayed 10 s | Effect lasts half as long | No effect at all |
| Screen Shake | Effect lasts half as long | Half as many shakes | No shakes |

The defence shop only needs: name, level, cost, short description, and whether it is already bought. The server applies the effect; the frontend just shows the resulting configuration from the start response.

### Buying rules
- A defence is bought **per round**, before starting an attack round (rounds 2 to 6).
- If the team's points are at least the cheapest defence cost, it **must** buy one before the round can start. A team with fewer points than the cheapest defence can start without buying.
- One defence per round. A second purchase attempt is rejected.
- The round-1 credit game has no attack and no shop.

---

## 5. Event timeline for one team

1. Login.
2. Round 1 (credit game). Cards, Stop.
3. **Breathing period, 3 minutes** (frontend-only timer). Shows points, the next round's attack name and description, and the **defence shop** for that round. The next round starts automatically when the 3 minutes end.
4. Start the next round: the intro screen shows the round title, description and a demo (every round has a demo in `gameConfig.demoQuestion`: a worked, unscored example with its answer and a short explanation; the balloon demo lets the player click each balloon until it bursts, to learn its burst click). The timer is **not** running yet.
5. The player presses **Play**. This starts the round timer on the server.
6. Gameplay until the timer ends (or all questions are done, or the credit game is stopped).
7. Round summary: points earned this round, total points, rank.
8. Repeat from 3 for rounds 3 to 6.
9. Final screen: totals and leaderboard.

The timer shown on screen must be derived from the server: `remaining = duration - (now - startedAt) - penaltySeconds`, using `startedAt` from the play response. Always re-sync from the server after any answer.

---

## 6. Screens to design

### Team screens
1. **Login**: team name and access code.
2. **Dashboard / waiting**: team name, current points, rank, list of rounds with status (locked, ready, in progress, completed), and the next action.
3. **Defence shop (breathing period)**: 3-minute countdown, reduced to 1 minute after a defence purchase; points balance, the next attack described, three defence cards (Basic / Advanced / Premium) with cost and effect, a "bought" state and a "not enough points" state, and a note when buying is mandatory.
4. **Round intro / demo**: round title, description, optional demo, a Play button.
5. **Credit game**: three face-down cards, current turn, round points and total points, rising risk tiers, a confirmed Stop button, reveal animation of all three cards, timer.
6. **BODMAS game**: expression, numeric input, submit button(s) (possibly several), timer, points, question counter, correct/wrong feedback.
7. **Missing Letters game**: pattern with the blank highlighted, hint, full-word input, penalty-question warning banner, timer, penalty seconds feedback.
8. **Turtle story game**: chapter heading and title, story text, prompt, four options, progress through chapters, a way to see earlier questions.
9. **Sudoku game**: 4x4 grid with fixed (locked) and editable cells, number input, Submit, timer.
10. **Balloon game**: one big balloon image (normal and burst versions per colour) that grows slightly on each click, Next button, current points, timer, screen shake effect. No click counter. The demo shows one balloon at a time.
11. **Round result**: points earned, total, rank, button to continue.
12. **Leaderboard**: ranked table of team name and points, showing the logged-in team's points and `?` for every other team. Ties share a rank.
13. **Attack overlays** (reusable): blur, blackout and shake wrappers around the game area, plus the penalty warning banner.

### Admin screens
1. **Admin login**: username and password.
2. **Create team**: form with team label, leader name, leader email. Step 1 shows a generated team name and a 6-digit access code as a preview. Step 2 confirms and registers the team.
3. **Admin leaderboard**: ranked table showing every team's points.
4. **Round progress**: team and round names, status, points earned, and start/completion times for each progress record.

---

## 7. API reference

Base URL (development): `http://localhost:3002/api`

All requests send and receive JSON. The browser must send cookies: use `credentials: "include"` (fetch) or `withCredentials: true` (axios). Authentication is by HTTP-only cookies set by the login routes. Teams use the cookie `token`; admins use the cookie `adminToken`.

All successful responses have this wrapper:

```json
{ "statusCode": 200, "data": { ... }, "message": "text", "success": true }
```

Errors on every route come back as `{ "success": false, "message": "..." }`. Common status codes: 400 bad input, 401 not logged in or wrong credentials, 404 not found, 409 not allowed right now (see messages below), 429 too many login attempts.

### 7.1 Team auth

| Method | URL | Body | Success data |
|---|---|---|---|
| POST | `/teams/login` | `{ "teamName": "Team1", "accessCode": "aval1" }` | `{ team: { _id, teamName, leaderName, leaderEmail, points, roundsPlayed, status } }` |
| GET | `/teams/me` | none | `{ team: { ...same } }` |
| POST | `/teams/logout` | none | `null` |
| POST | `/teams/fullscreen-exit` | `{ "eventId": "unique-browser-event-id" }` | `{ exitCount, maxExitWarnings, disqualified }` |

Team gameplay requires browser fullscreen; the first five recorded exits show warnings. The sixth disqualifies the team, zeros its points and every round's `pointsEarned`, marks every round completed, and blocks further team gameplay requests. The admin portal is not subject to fullscreen enforcement.

### 7.2 Round information

| Method | URL | Notes |
|---|---|---|
| GET | `/rounds` | Team cookie. Returns `{ rounds: [{ _id, roundNumber, roundName, roundType, roundDescription, duration, status, attackEnabled, gameConfig: { gameType, title }, progressStatus, pointsEarned }] }` in play order. `progressStatus` is this team's status for the round: `not_started`, `in_progress` or `completed`. The dashboard displays `pointsEarned` for completed rounds. |
| GET | `/rounds/:roundId` | Returns `{ round: { _id, roundNumber, roundName, roundType, roundDescription, duration, status, gameConfig, attackEnabled, attack: { attackName, attackType, description, configuration } } }`. Assessment rounds never include questions. Attack configuration here is the base (undefended) configuration and is trimmed to public fields. |

`roundType` is `credit_earning` or `assessment`. `gameConfig.gameType` is one of `card_gamble`, `bodmas`, `missing_letters`, `turtle_family`, `sudoku`, `balloon_burst`. `gameConfig` also has `title` and `description`, and may have `demoQuestion`.

### 7.3 Defence shop

| Method | URL | Body | Success data |
|---|---|---|---|
| GET | `/rounds/:roundId/defences` | none | `{ teamPoints, defences: [{ _id, defenceName, level, cost, description }], selectedDefence }` sorted cheapest first. `selectedDefence` is `null` or `{ _id, defenceName, level, cost }`. |
| POST | `/rounds/:roundId/defence` | `{ "level": "basic" }` (`basic`, `advanced` or `premium`) | `{ defence: { _id, defenceName, level, cost, description }, teamPoints }` |

Errors: 409 "Not enough points", 409 if a defence was already bought for the round.

### 7.4 Starting and playing a round

Every round uses the same three steps. `start` prepares the round (no timer). `play` starts the timer. Then round-specific calls.

**POST `/rounds/:roundId/start`** (body `{}`)

```json
{
  "round": { "_id", "roundNumber", "roundName", "roundType", "roundDescription", "duration", "gameConfig" },
  "progress": { "_id", "status": "in_progress", "startedAt": null, "currentQuestionIndex": 0,
                "completedQuestions": [], "pointsEarned": 0, "penaltySeconds": 0,
                "selectedDefence": null, "attackSchedule": [], "completedAt": null },
  "attack": { "_id", "attackName", "attackType", "description", "configuration": { } },
  "attackSchedule": [ 12, 58, 101, 160, 233 ],
  "defenceOptions": [ ]
}
```
`attack`, `attackSchedule` and `defenceOptions` are present only for rounds with an attack. `attack.configuration` already has the bought defence applied. Calling `start` again is safe and returns the same state. Error 409 "Buy a defence before starting this round" when buying is mandatory and not done.

**POST `/rounds/:roundId/play`** (body `{}`). Starts the timer the first time only. Returns:
- all rounds: `{ startedAt, duration, progress }`
- credit round: plus `cardTurn` (the turn number the server expects next), `cardRiskLevel`, and `cardRiskMultiplier`
- balloon round: plus `balloon` (`null` before the first balloon, otherwise `{ turn, color }`)
- other assessment rounds: plus `currentQuestion`

`currentQuestion` is `{ _id, questionCode, questionType, questionData, points, isPenaltyQuestion }`. `questionData` depends on the game:

| Game | `questionData` |
|---|---|
| bodmas | `{ expression: "(8 + 4) * 3 - 10" }` |
| missing_letters | `{ pattern: "TURT_E", missingIndex: 4, hint: "..." }` |
| turtle_family | `{ chapter, title, prompt, options: { A, B, C, D } }` |
| sudoku | `{ grid: [[1,0,3,4],[3,4,0,2],[2,1,4,0],[4,3,2,1]] }` (0 = empty) |

If the page is refreshed, call `start` then `play` again to restore the current state. The timer does not restart.

**POST `/rounds/:roundId/answer`** (all assessment rounds except balloon)

Body: `{ "questionCode": "BOD-07", "answer": ... }`. `answer` is a number for BODMAS, the complete word as a string for Missing Letters, a letter `"A"` to `"D"` for Turtle, and a 4x4 array of numbers for Sudoku. `questionCode` must be the current question.

Correct answer:
```json
{ "correct": true, "pointsAwarded": 15, "teamPoints": 85, "progress": { }, "roundCompleted": false,
  "nextQuestion": { "questionCode", "questionType", "questionData", "points", "isPenaltyQuestion" } }
```
`nextQuestion` is absent when `roundCompleted` is true.

Wrong answer: `{ "correct": false }`. In the Turtle round every wrong answer costs 2 points (never below zero) and the response is `{ "correct": false, "pointsDeducted": 2, "teamPoints": 38 }`. On a Missing Letters penalty question it also includes `penaltyApplied` (seconds taken off, once per question) and `totalPenaltySeconds`.

Errors: 409 "Play has not started", 409 "Round time has expired", 409 "Submitted question is not the current question".

**POST `/rounds/:roundId/card`** (credit round). Body `{ "cardIndex": 0, "turn": 19 }`. `cardIndex` is 0 to 2. `turn` must equal the server's current turn: use `cardTurn` from `play`, then `nextTurn` from each response. Picks after the first are limited by a server-enforced 2-second cooldown. Returns `cardPickAvailableAt` so the client can show the cooldown, plus the actual `cardValues` for the revealed hand:
```json
{ "cards": ["cat","lion","rock"], "cardValues": { "cat": 10, "rock": 0, "lion": -10 },
  "pickedIndex": 0, "picked": "cat", "pointsChange": 10, "riskLevel": "Rising stakes",
  "riskMultiplier": 2, "noPayoutHand": false, "teamPoints": 40, "roundPointsEarned": 20,
  "nextTurn": 20, "nextRiskLevel": "High stakes", "nextRiskMultiplier": 3,
  "cardPickAvailableAt": "2026-12-01T10:00:02.000Z" }
```
`cards` is all three faces of the turn just played, for the reveal. The card values are multiplied by the current risk tier, except on a no-payout hand where all values are 0. `noPayoutHand` is disclosed only after the pick. 409 "This turn has already been played" means the turn number was wrong.

**POST `/rounds/:roundId/balloon`** (balloon round)
- First balloon: body `{}`. Returns `{ balloon: { turn: 0, color: "red" }, switchAvailableAt }`.
- Every later call is the Next button: body `{ "turn": 0, "clicks": 5 }` where `turn` is the current balloon's turn and `clicks` is how many times the player clicked it. Returns:
```json
{ "burst": false, "pointsBanked": 5, "teamPoints": 90, "roundPointsEarned": 25,
  "balloon": { "turn": 1, "color": "green" }, "switchAvailableAt": 1790000000000 }
```
`burst: true` means `clicks` reached the colour's burst click and 0 points were banked. The frontend shows the burst image locally on that click, stops counting clicks, and lets the player press Next (sending the clicks it counted). The burst clicks are in `gameConfig.balloonTypes`, e.g. `{ red: { burstClicks: 5 }, ... }`.
Players can click each balloon at most once per second and must wait 3 seconds after it appears before switching to the next one. `switchAvailableAt` is the server timestamp (milliseconds since epoch) when switching is allowed.

**POST `/rounds/:roundId/complete`** (body `{}`). Ends the round. Credit round: allowed any time (this is the Stop button). Assessment rounds: only allowed once the time has run out (otherwise 409). Returns `{ progress }`. Completing twice is safe.

### 7.5 Leaderboard

| Method | URL | Auth | Success data |
|---|---|---|---|
| GET | `/leaderboard` | none | `[ { rank, teamName } ]` highest first, equal points share a rank; points are not exposed |
| GET | `/leaderboard/me` | team cookie | `{ teamName, points, rank }` |

### 7.6 Admin

| Method | URL | Body | Success data |
|---|---|---|---|
| POST | `/admin/login` | `{ "username", "password" }` | `{ username }` (sets `adminToken` cookie). 5 failed attempts in 15 min give 429. |
| POST | `/admin/logout` | none | `null` |
| POST | `/admin/generateAccessCode` | `{ "teamName": "Alpha", "leaderName": "Asha Rao", "leaderEmail": "asha@example.com" }` | `{ teamId, teamName: "Alpha_LOST01", leaderName, leaderEmail, accessCode: "483920", previewToken, expiresInSeconds: 900 }` |
| POST | `/admin/register` | `{ "previewToken": "..." }` | `{ team: { teamId, teamName } }` |
| GET | `/admin/session` | admin cookie | `{ authenticated: true }`, independent of whether any teams exist |
| GET | `/admin/` | admin cookie | `[ { rank, teamName, points } ]` highest first, equal points share a rank; an empty team collection returns `[]` |
| GET | `/admin/round-progress` | none | `{ progress: [{ teamName, roundName, roundNumber, status, pointsEarned, startedAt, completedAt, updatedAt }] }` |

`generateAccessCode` only previews; nothing is saved until `register`. The preview token expires after 15 minutes. `teamName` is letters and numbers only, 1 to 40 characters.
Round-progress records keep team and round name snapshots alongside their references. The admin round-progress view backfills those snapshots for existing records when the names are available.

### 7.7 Open items (backend not built yet)
- The server does not yet stop a team starting round 3 before finishing round 2. The frontend should enforce the order for now.

---

## 8. Rules the UI must respect

- Never show correct answers. The browser does not have them.
- The timer is server-based. Show a countdown from `startedAt` and `duration`, subtract `penaltySeconds`, and re-sync after each response. A round the server says has expired must end the game screen.
- Show feedback for every answer: correct (points added), wrong (stay on the question).
- Do not reveal the attack schedule to the player ahead of time. It is for the frontend to trigger effects at the right moment.
- During the balloon round do not show a click counter or burst clicks.
- The 3-minute breathing period is a frontend timer between rounds. When it ends the frontend calls `start` for the next round automatically.
- Keep the layout usable on a laptop screen, with large readable text, because teams play under time pressure.

---

## 9. Suggested prompt for a design tool

Paste this document, then ask for one screen at a time, for example:

> Using the context above, design the **Defence shop (breathing period)** screen for a laptop. Theme: treasure-hunt mystery. Show the 3-minute countdown, the team's points, a card describing the upcoming attack, and three defence cards (Basic, Advanced, Premium) with cost, effect text, a bought state and a disabled "not enough points" state. Give me the layout, colours, fonts, component list and spacing, plus the Tailwind CSS classes.

Good screens to ask for first: Login, Dashboard, Defence shop, Credit game, then one screen per remaining game, the attack overlays, the round result, and the leaderboard.
