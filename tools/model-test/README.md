# Coach model comparison

Runs 10 realistic coach questions (two test users: an English-speaking man on a cut, a Finnish-speaking woman)
on Claude Opus 5.5, Sonnet 5.5 and Haiku 5.5 with the app's real coach rules and user data,
and records each answer, its cost and speed. Run it from GitHub: Actions → "Coach model test" → Run workflow.
Needs the repository secret `ANTHROPIC_API_KEY`. The whole run costs well under $1.

The intro files are the coach rules + user data the app sends, generated from tests/e2e/seeds (fake test users).
