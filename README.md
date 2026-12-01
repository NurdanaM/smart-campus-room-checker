# Smart Campus Room Availability Checker

A small web app that checks if a campus room is free for a requested time slot.
All bookings and rooms are **fictional test data**.

Built originally with Bolt.new (AI-assisted), now maintained with Git, GitHub issues,
pull requests and code review (AI-Driven Software Engineering, Practice #13).

## Rules (acceptance criteria)

| ID  | Rule |
|-----|------|
| AC1 | Start time must be in the future. |
| AC2 | Duration must be > 0 and ≤ 120 minutes. |
| AC3 | Overlapping bookings are unavailable. |
| AC4 | A blocked room is unavailable. |
| AC5 | The result is clear; existing bookings stay unchanged. |
| AC6 | Invalid inputs show understandable feedback. |

## Requirements

- Node.js 18 or newer
- npm

## Setup

```bash
npm install
```

## Run the app

```bash
npm run dev
```

Then open the local URL shown in the terminal (usually http://localhost:5173).

## Run the tests

```bash
npm test
```

Tests use Vitest. All tests should pass before a pull request is merged.

## Team workflow

1. Create an issue first (problem, steps to reproduce, acceptance criteria, owner, labels).
2. Create a branch for that issue, e.g. `fix/duration-feedback`.
3. Commit with a clear message that references the issue (e.g. `refs #1`).
4. Push the branch and open a pull request into `main`. Never push directly to `main`.
5. A teammate reviews the PR. The author does not approve their own PR.
6. Merge only when tests pass and a human reviewer approved.

## Safety

- No real personal data, passwords, API keys or `.env` files in this repository.
- AI tools may suggest changes and reviews, but a human checks and approves every merge.
