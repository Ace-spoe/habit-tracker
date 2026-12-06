# HabitFlow Prompts

## KICKOFF
Task T-xx. Read AGENTS.md, docs/ARCHITECTURE.md and docs/tasks/T-xx.md.
Stay in plan mode: explore, then give me the files to change, the tests to write first, the risks and open questions. Do not edit anything.

## IMPLEMENT
Plan approved. Write the failing tests first and show me they fail. Then make the smallest change that passes. Run lint, tests and build. Stop and ask if you need a dependency or a decision that is not in the docs.

## DEBUG (learning mode: use it when you want to find the fix yourself)
Bug: <symptom>. Do not fix it yet. Ask me up to 3 guiding questions about what I think is happening, then wait.

## CORRECT
Update the Gotchas section of AGENTS.md so this mistake does not repeat.

## REVIEW
Review `git diff main...HEAD` as a skeptical senior reviewer. Check: the AGENTS.md domain rules, missing tests, time-zone bugs, authorization and injection, accessibility, needless dependencies, scope creep. For each problem give file, line, why and the fix. Do not rewrite code. Group as Must fix / Should fix / Nit.

## SHIP
Run lint, tests and build for every package changed on this branch and fix failures. Summarize the diff in 5 lines, add an entry to docs/DECISIONS.md if we made an architecture decision, and commit with a conventional message. Do not push.

## RESUME (after a dropped session)
Read AGENTS.md, docs/tasks/T-xx.md, `git status` and `git diff`. Tell me what is done and what is left, then continue from there.
