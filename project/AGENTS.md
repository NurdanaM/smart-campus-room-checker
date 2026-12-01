## Project
Smart Campus room availability checker; one room, fictional data.
Files: index.html (UI), style.css (styles), main.js (handler and fixtures).
## Constraints
Preserve AC1–AC6; no backend, login, database or booking creation.
Do not change the visual design or result messages.
Forbidden: Singleton, Factory, class hierarchies, extra patterns, new features.
## Engineering rules
Prefer pure functions and minimal changes; use at most 2 justified patterns.
Planned refactoring: extract checkAvailability() into availability.js.
Do not mutate booking fixtures; keep responsive UI feedback (desktop and mobile).
## Acceptance criteria
AC1: reject start >= end (reversed or equal interval) and past requests.
AC2: reject durations longer than 120 minutes.
AC3: reject a blocked room.
AC4: reject overlaps; allow bookings touching only at endpoints.
AC5: do not mutate booking data.
AC6: retain clear desktop/mobile feedback.
## Verification
There are no tests yet. Allowed: add ONE test runner (Vitest) as a dev dependency and a script "test": "vitest run". Run with: npm test
Add focused regression tests for AC1–AC6; never weaken or delete assertions.
Report changed files, rationale and test evidence.
