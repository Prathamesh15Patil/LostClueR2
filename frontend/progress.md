# LostClueR2 Frontend Progress

Last updated: 28 November 2026

## Project Summary

The frontend is a React 19 single-page application built with Vite and Tailwind CSS. It currently provides the team login experience and a team dashboard for the Technical Treasure Hunt event.

## Built So Far

### Application Foundation

- Created the React application with Vite.
- Configured Tailwind CSS through the Vite plugin.
- Added global theme variables for the dark green, cream, gold, and muted color palette.
- Added the main application entry point and global CSS.
- Added a lightweight pathname-based application router:
  - `/` shows the team login page.
  - `/dashboard` shows the team dashboard.

### Team Login

- Built the team login page with event branding and a team access panel.
- Added team name and access code inputs.
- Added required-field validation and password-style access code handling.
- Added a loading state while login is being submitted.
- Added API error display within the form.
- Redirects successful team logins to `/dashboard`.
- Includes a helpful organiser-support message for login issues.

### Routing and Authentication

- Replaced pathname checks with React Router routes.
- Added team route protection using `GET /teams/me`.
- Added admin route protection using `GET /admin/`.
- Added route parameters for defence shops and round pages.
- Uses declarative navigation for login, logout, round, summary and leaderboard transitions.

### Defence and Round Flow

- Added the defence shop with a three-minute breathing-period countdown, reduced to one minute after purchasing a defence.
- Added defence purchase states, insufficient-points states and mandatory-purchase messaging.
- Added the server-driven round start and play flow.
- Added round intro and optional balloon demo content.
- Added refresh restoration by calling start and play again.
- Added round summaries and the team leaderboard.

### Gameplay Screens

- Added the credit card round with server-revealed cards and stop/keep-points completion.
- Added BODMAS gameplay with real and decoy Submit buttons.
- Updated Multiple Submit: 10 buttons normally, 5 with Basic defence, and all 10 with Advanced defence, which blinks the randomly selected active button three times on each question. Basic defence shows the active button immediately and reveals its four decoys after five seconds on each question.
- Added Missing Letters gameplay with penalty-question warnings.
- Added Turtle Family chapter and question navigation with previous-answer history.
- Added the interactive 4x4 Sudoku grid.
- Added Balloon Burst pumping, banking and local attack feedback.
- Fixed the initial timer race so the card round no longer completes before `startedAt` becomes available.

### Attack Effects

- Added reusable timed Blur, Blackout and Screen Shake state handling.
- Added Multiple Submit decoy rendering.
- Added Time Penalty feedback using the server response.
- Uses server-provided attack schedules and defence-adjusted configurations.

### Admin Screens

- Added admin login and logout.
- Added two-step team creation: preview generation and registration confirmation.
- Added the admin leaderboard.

### Team Dashboard

- Fetches and combines dashboard data from three API endpoints.
- Displays the team name, available points, and current leaderboard rank.
- Displays a loading state while data is being retrieved.
- Displays a clear error state when dashboard data cannot be loaded.
- Provides a return-to-login action after a data-loading failure.
- Determines and highlights the next available round.
- Shows round progress as completed, in progress, ready, or locked.

### Round Progress

- Renders rounds in a two-column desktop list and a single-column mobile list.
- Shows round number, name, and description.
- Highlights ready and in-progress rounds.
- Uses sequential unlocking: a round is ready only after all previous rounds are completed.
- Includes completed, in-progress, ready, and locked status pills.

### Navigation and Session Actions

- Added the shared brand mark component.
- Added a dashboard event header.
- Added team logout handling through the backend API.
- Redirects after successful logout.
- Displays logout errors in the dashboard header.

### API Integration

- Centralised browser API calls in `src/services/api.js`.
- Uses cookie credentials for team session authentication.
- Uses `VITE_API_BASE_URL` when configured.
- Defaults to `http://localhost:3002/api`.
- Sends JSON request bodies and expects a standard `{ success, data, message }` response shape.
- Throws the API message or an HTTP status fallback on failed requests.

### Responsive Design

- Added responsive layouts for desktop, tablet, and mobile widths.
- Adjusted login, header, points card, round cards, and footer layouts for narrow screens.
- Added focus-visible styles for buttons, links, and inputs.
- Added reduced visual noise and appropriate mobile spacing.

## Integrated API Endpoints

The frontend currently calls:

- `POST /teams/login`
- `POST /teams/logout`
- `GET /teams/me`
- `GET /rounds`
- `GET /leaderboard/me`

## Main Frontend Structure

```text
frontend/
  public/                 # Static images and favicon assets
  src/
    assets/               # Local image assets
    components/
      dashboard/         # Dashboard header and round list
      login/             # Login page header and form
      BrandMark.jsx
      PrimaryButton.jsx
    pages/
      Login.jsx
      Dashboard.jsx
    services/
      api.js              # Shared API request helper
    App.jsx               # React Router application setup
    App.css               # Screen and component styles
    index.css             # Tailwind and global theme styles
    main.jsx              # React application entry point
```

## Available Scripts

Run these commands from the `frontend` folder:

```bash
npm run dev
npm run build
npm run lint
npm run preview
```

## Remaining Work

- Validate the card-round refresh, timer and manual stop flow in a live browser session.
- Improve session-expiry feedback and automatic redirect handling on individual gameplay API errors.
- Add automated component and API integration tests.
- Verify server-provided demo and round data against live seeded MongoDB data.
- Verify all timed attack schedules and refresh scenarios in a running browser.
- Confirm team leaderboard tie handling with live data.
- Add the backend-enforced round ordering for rounds 3 onward; the frontend currently relies on dashboard sequencing and the documented backend open item.
- Verify the full UI across supported browsers and screen sizes.
