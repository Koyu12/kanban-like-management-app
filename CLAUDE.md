## Agent skills

### Issue tracker

Issues live in GitHub Issues for Koyu12/kanban-like-management-app, managed with the `gh` CLI. See `docs/agents/issue-tracker.md`.

### Triage labels

Default five-role vocabulary: needs-triage, needs-info, ready-for-agent, ready-for-human, wontfix. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: one `GLOSSARY.md` plus `docs/adr/` at the repo root. See `docs/agents/domain.md`.

## Workflow

- One branch per ticket, named `<type>/<issue#>-<slug>` (e.g. `feat/3-email-auth`), created from up-to-date `main`.
- When a ticket is done (tests, typecheck and lint green, code review applied): push the branch and open a PR with `gh pr create`.
- PR body: what changed, how it was verified, anything left open, and `Closes #<issue>`.
- Never merge PRs or push to `main` directly; the user reviews and merges.
