---
name: habit-domain
description: Rules and worked examples for HabitFlow schedules, streaks, skip days, date keys and time zones. Use whenever touching streak, schedule, completion or reminder logic, or writing tests for them.
---

# HabitFlow domain rules

Streak walk (daily and weekdays schedules):
1. Start at today in the user's time zone. Today scheduled and done = count 1. Today scheduled but not done yet = pending: it neither breaks nor counts.
2. Walk back through earlier scheduled days: done = +1, skipped = neutral (no count, no break), missed = stop.
3. Unscheduled days are ignored.
Best streak = the longest such run in all history.

Streak (timesPerWeek / timesPerMonth): count consecutive finished periods (ISO weeks starting Monday, calendar months) that met the target. The current period never breaks the streak; it adds +1 once the target is met. Skip does not apply to these schedules.

## Worked cases (use as test fixtures)
schedule                | history                                   | today        | current | why
daily                   | done Mon, Tue, Wed                        | Wed done     | 3       | simple run
daily                   | done Mon, Tue, Wed                        | Thu pending  | 3       | pending today does not break
daily                   | done Mon, Tue; Wed missed                 | Thu pending  | 0       | Wed missed breaks it
daily                   | done Mon; skipped Tue; done Wed           | Wed done     | 2       | skip is neutral
weekdays Mon/Wed/Fri    | done Mon, Wed, Fri                        | Sat          | 3       | Tue and Thu ignored
timesPerWeek 3          | week A 3/3, week B 3/3, week C 1/3 so far | mid week C   | 2       | week C still in progress
timesPerWeek 3          | week A 3/3, week B 2/3 (finished)         | next week    | 0       | week B missed the target

## Date keys and time zones
- The client computes dateKey in its own zone. The server checks it against today in user.timezone (allowed: today and the previous 7 days).
- Example: a user at UTC+3 checks in at 01:00 local on Wednesday (22:00 UTC Tuesday). dateKey is Wednesday even though the server clock says Tuesday.
- DST days have 23 or 25 hours: never add 24 hours to move a day; use calendar arithmetic from the date library.
- Domain functions take `now` and `timeZone` as arguments. Tests must cover DST, month end and year end.
