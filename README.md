# LostClueR2

LostClueR2 is a team-based, multi-round treasure-hunt game. Teams sign in with
their access codes, play timed challenges, earn points, and compete on a
leaderboard. An admin area supports managing teams and monitoring scores and
round progress.

Lost Clue is more than a series of puzzles: it is a team strategy event. Teams
race through timed challenges, earn points, and decide which defences to buy
before facing attacks that can interfere with later rounds. Choosing how to
spend points and working together are part of the challenge.

## Live application

[Open Lost Clue](https://lostclue.prathameshvibe.xyz/)

The frontend is hosted on Vercel and the backend runs on Render. Render may
put the backend to sleep when it is idle, so your first login or API request
can take longer while the server wakes up. If it does not respond right away,
wait a moment and try again.

## Screenshots

### Team login

![Lost Clue team login screen](frontend/public/screenshots/team-login.png)

### Team dashboard and round progress

![Lost Clue team dashboard showing round progress](frontend/public/screenshots/team-dashboard.png)

### Fullscreen warning

![Lost Clue fullscreen warning during team play](frontend/public/screenshots/fullscreen-warning.png)

## Features

- Team login and a dashboard for available rounds
- Timed rounds with progress and score tracking
- Credits, purchasable defences, and round attacks
- Team leaderboard
- Admin tools for team registration and round monitoring

## Tech stack

- **Frontend:** React, Vite, Tailwind CSS
- **Backend:** Node.js, Express
- **Database:** MongoDB with Mongoose

## System design

The application is split into a browser-based frontend, a JSON API, and a
MongoDB database:

```text
Team / admin browser
        |
        | React pages and API requests
        v
Express API  <---->  MongoDB
        |
        +-- team and admin authentication
        +-- round, answer, score, and leaderboard operations
```

The React app handles the player and admin interfaces and calls the backend
through a shared API client. The Express API exposes separate route groups for
teams, rounds, gameplay, leaderboards, and administration. Team and admin
sessions use separate signed authentication cookies; protected API routes
verify the appropriate session before allowing access.

MongoDB stores teams, round definitions, questions, attacks, defences, and
per-team round progress. A round-progress record links one team to one round
and holds that team's current status, question order, score, selected defence,
and server-side game state. The unique team/round index prevents duplicate
progress records for the same pairing. Gameplay requests update this progress
through the API, which provides a shared source of truth for scores and
leaderboard results.

## Round progress and points

Rounds have an availability status of **upcoming**, **active**, or
**completed**. Separately, each team's progress in a round is **not started**,
**in progress**, or **completed**. Teams unlock rounds in order; the next round
becomes available after the previous one is completed. Progress records track
the team's current question, points earned in that round, and start/completion
times, so an in-progress round can be resumed from its saved server state.

Correct answers and other game-specific actions award points. The system keeps
points earned in each round separate from the team's cumulative point balance.
Some rounds let teams earn and bank points; buying a defence spends from the
team balance, and game rules or penalties may deduct points. The leaderboard
ranks teams by their cumulative balance.

## Admin panel

The protected admin panel lets event organisers generate access codes and
register teams, email team credentials to leaders, view the team leaderboard,
and monitor round progress. The progress view shows each team's round status,
points earned, start/completion times, duration, and last update, with an
option to filter for completed rounds.

## Getting started

You will need Node.js, npm, and access to a MongoDB database.

### 1. Configure the backend

Copy `backend/.env.example` to `backend/.env` and set the required values,
including `MONGO_URI`, `JWT_SECRET`, `ADMIN_JWT_SECRET`, `ADMIN_USERNAME`, and
`ADMIN_PASSWORD`. Use different, strong values for the two JWT secrets. The
example file describes the optional email and frontend-origin settings.

In a terminal:

```bash
cd backend
npm install
npm run dev
```

The API runs on port `3002` by default.

### 2. Start the frontend

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

Vite prints the local frontend URL when it starts. By default, the frontend
connects to the API at `http://localhost:3002/api`. To use another API URL, set
`VITE_API_BASE_URL` for the frontend.

### Seed data

The backend includes seed data for development. Seeding **deletes existing
database data**, so only do this with a development database after reviewing
`backend/scripts/seed.js`. It requires `SEED_DB=true` and a configured
`MONGO_URI`; then run `npm run seed` from `backend`.
