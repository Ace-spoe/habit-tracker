# UNSLOP-PLAN — HabitFlow Full UI Unslop, Bug Fixes & Rewarding Motion

**Branch:** `feat/unslop-ui` (branch from latest `main`)  
**Scope:** Frontend UI craft, real visual bug fixes, and joyful/rewarding micro-interactions across every route, shell, overlay, and component in `client/`. **Zero features removed. Zero backend/DB/domain-rule changes** (except noting the optional `/api/v1/auth/me` 401 retry suppression if handled in client `AuthContext.jsx`).  
**Status:** Plan approved by user — ready for execution in a fresh chat.

> Attribution: Visual audit and 9-pass sequence follow **unslop** by Damir Sokolovsky (`@heydamir`), CC BY 4.0. Targeted UX/accessibility/chart/stack checks were verified with **ui-ux-pro-max** (`search.py` via `C:\msys64\mingw64\bin\python.exe`). **Note:** `ui-ux-pro-max`'s top `--design-system` style match (`Claymorphism`) was intentionally skipped — it conflicts with HabitFlow's calm, matte, forgiving ledger direction.

---

## 1. Locked Decisions (Approved by User)

| Area | Locked Decision | Notes |
| --- | --- | --- |
| **Direction** | **Calm, steady, encouraging daily ledger — with lively, rewarding motion on real achievements** | Quiet matte surfaces + 8% hairlines in chrome; joyful energy reserved for completing habits, advancing streaks, hitting milestones, and the 12-week Streak Board. |
| **Default palette** | **`teal`** (keep **all 6 selectable palettes**) | Matches HabitFlow's original manifest (`#0d9488`) & favicon identity instead of generic AI dark-blue/cobalt. Fix all 18 hardcoded `teal`/`amber`/`rose` classes so every palette renders cleanly. |
| **Fonts** | **Approved new dep:** `@fontsource/instrument-sans` (no mono font — user rejected `JetBrains Mono`) | Use `Instrument Sans` (`400`, `500`, `600`) everywhere with CSS `font-variant-numeric: tabular-nums` so numbers still align cleanly without a monospace look. Drop `700/800/900` weights. |
| **Icons** | **Approved new dep:** `lucide-react` (`16px` / `18px`, `strokeWidth={1.5}`) | One uniform icon family across the entire app. Replaces all 24 ad-hoc inline SVGs and heavy FontAwesome Solid icons in nav/cards/controls. Decorative icons beside text get `aria-hidden="true"`; icon-only buttons get explicit `aria-label` + state (`aria-pressed`/`aria-expanded`). |
| **Settings vs Profile** | **Clean separation — keep both routes, zero features removed** | **Profile** (`/profile`): identity (avatar upload/remove, username/email, change password, log out, delete account) + clear link to Settings. **Settings** (`/settings`): theme mode, 6 palettes, time zone, push reminders, ICS calendar feed, JSON/CSV export. |
| **AI Coach placement** | **Remove floating bottom-right FAB; dock cleanly inside sidebar footer / top utility row** | Fixes live overlap bugs on `/calendar`, `/insights`, and `/settings`. Swap `faWandMagicSparkles` for a calm `MessageSquare` / `Terminal` / `Sparkles`-free Lucide icon. Command Palette (`Ctrl+K`) and AI Confirmation Card stay 100% intact. |
| **Brand mark & footer** | **One flat single-color HabitFlow mark** + **`© 2026 HabitFlow`** | Unify `client/public/favicon.svg`, `Nav.jsx`, `AppShell.jsx`, and `client/vite.config.js` manifest (`theme_color` aligned to teal). Drop fake corporate `Technologies Inc.` to match open-source `Terms.jsx`. Fix `<title>Habit Flow</title>` → `HabitFlow`. |
| **Dependencies approved** | `lucide-react`, `@fontsource/instrument-sans` | Read current docs before installing (`AGENTS.md`). Remove unused `@fortawesome/*` & `@fontsource/poppins` only **after** all imports are migrated and tests/build pass (optional cleanup step). |

---

## 2. Visual Direction & Token Ramp

- **Product:** A forgiving personal habit tracker with neutral skip days (`»`), 2-minute minimums, and local time-zone streaks.
- **Character:** Calm, steady, encouraging, alive when you act.
- **World:** A paper daily ledger on a quiet desk — matte surfaces, fine ink hairlines, one teal accent.
- **Moments:** (1) The **12-week Streak Board** & rolling **7-day strip**; (2) The **full-width Completion Curve** in Insights; (3) The **check-in celebration micro-interaction** when you complete a habit or hit 100% for the day.
- **Signature:** The neutral skip glyph (`»`) + single-ring local-date marker for today.

### Target Scales
- **Spacing (4px grid):** `4 · 8 · 12 · 16 · 20 · 24 · 32 · 40 · 48`
- **App shell:** `240px` docked sidebar (`36px` nav rows, `2–4px` gap, `16px` icons in uniform `20px` box); fluid main area capped at `1440px` with `24–32px` page padding; mobile bottom nav ≤ 5 items with `safe-area-inset-bottom`.
- **Nested radii:** Panel `16px` · Card `12px` · Control/button/input `8px` · Tag/keycap `4–6px` (rule: `inner = outer - padding`, never `< 4px`).
- **Type:** `400` body, `500` UI/headings, `600` rare emphasis; **sentence case everywhere**; zero `italic`; floor UI text at `12px` (`11px` only for micro chart ticks); `tabular-nums` on every number, date, streak, count, and percent; `text-wrap: balance` on short hero headings (no forced `<br/>`).
- **Light (`Paper` / Teal default):** Canvas `#f7f4ee` · Sidebar `#ebe4d8` · Card `#fdfbf7` · Raised `#efe9df` · Ink `#1f1b16` / `#5e554a` / `#736a5f` · Hairline `rgba(31,27,22,0.08)` · Accent `#0f766e` (on-accent `#ffffff`, 4.5:1+ contrast).
- **Dark (`Graphite` / Teal default):** Sidebar `#0f0f10` · Canvas `#141415` · Card `#19191b` · Raised `#232325` · Ink `#ededed` / `#a1a1a6` / `#85858b` · Hairline `rgba(237,237,237,0.08)` · Accent `#2dd4bf` (on-accent `#081c1a`, 4.5:1+ contrast).
- **Other 5 palettes (`cobalt`, `mono`, `amber`, `forest`, `berry`):** Keep selectable in `ThemeContext.jsx` / `index.css`; flatten heavy glass/glow vars into matte surface steps + hairlines.

---

## 3. All 12 Live Bugs Caught (Must Fix)

Every bug below was confirmed directly in live Playwright screenshots captured from `http://localhost:5173/` against the connected dev database:

1. **Wall of giant solid-blue `Complete Today` bars** (`client/src/features/habits/TodayView.jsx`) — Full-width buttons stacked 4× vertically inside triple-nested boxes overwhelm `/dashboard`. → Collapse to one calm hairline row with compact right-aligned `Mark done` / `Done` / `Skip` / `Note` controls beside the 7-day strip.
2. **Weekly Habit Status rings ALL show `0%`** (`client/src/pages/Insights.jsx`) — Directly contradicts `Consistency by Weekday` showing `6%–50%` right below it. → Audit & fix the `weeklyRings` data mapping; consolidate duplicate weekday displays so weekday rates appear once clearly.
3. **Completion Curve SVG squished in center** (`client/src/pages/Insights.jsx`) — Fixed `viewBox="0 0 320 100"` leaves huge empty margins left and right inside a full-width card. → Make the SVG span the full card width cleanly with responsive sizing, labeled axes, muted gridlines, ≤20% area fill, keyboard-focusable points, and `pathLength` draw animation. Also normalize `5/4 done 100%` & `5/2 done 100%` fractions and clarify the 7-day `Weekly review` vs 30-day window label mismatch.
4. **Floating `AI Coach` pill covers live UI** (`client/src/components/AiCoachFab.jsx`) — Literally covers `21%` on `Gym` (`/insights` Habits tab), covers `Due today` on `Walking` (`/calendar`), and overlaps `Reminders` (`/settings`). → Remove floating fixed pill; dock trigger inside sidebar footer / header utility bar. (Satisfies WCAG 2.2 AA `Focus Not Obscured`.)
5. **Every row inside Command Palette is ALL CAPS** (`client/src/components/CommandPalette.jsx`) — `<Command.Group className="uppercase tracking-wide">` inherits into all child `<Command.Item>` labels (`GO TO TODAY`, `/DASHBOARD`, `MARK DONE: RUNNING`). → Use sentence case on headings and `normal-case` on items; deduplicate `Today`/`Dashboard` and `Insights`/`Overview` entries.
6. **Hardcoded teal checkbox inside Cobalt blue theme** (`client/src/features/reminders/ReminderSettingsCard.jsx`, `HabitFormDialog.jsx`, `NoteDialog.jsx`, `OnboardingFlow.jsx`, `PushPermissionPrompt.jsx`, `Profile.jsx`) — `18` leftover hardcoded `teal`/`amber`/`rose` classes cause a bright teal checkbox to appear on live `/settings` in Cobalt theme, plus `bg-rose-600` & `shadow-teal-*`. → Replace every single one with semantic CSS variables (`accent-[var(--hf-accent)]`, `bg-danger`, neutral elevation).
7. **Broken floating blue ring dot & ungrounded bars on `/` and `/register`** (`client/src/pages/Home.jsx`, `client/src/pages/Register.jsx`) — The Wednesday highlight dot floats in mid-air above the `100` gridline, and bars sit above the `0` axis. → Replace both with crisp, aligned coded product previews (Home: forgiving Today-card + heatmap preview; Register: calm current-day preview, no `x: "-100%"` slide).
8. **Calendar visual & state glitches** (`client/src/pages/Calendar.jsx`) — Past missed days form a punitive red `✕` wall; Inspector buttons wrap awkwardly (`Add Note` orphan row 2); `Week` header `Wed, Dec 23` wraps onto 2 lines (uneven column baseline) and names truncate to `Read 2...` / `Drink w...`; `Agenda` duplicates `Due today` 6× left and 5× right simultaneously; `Running` & `Eat` show `Due today` in Inspector while `/habits` labels them `Not today`. → Soften missed past days, fix `Running`/`Eat` due-status consistency with `scheduleUtils`, prevent header wraps (`whitespace-nowrap` / compact labels), keep buttons cleanly aligned with `flex-wrap gap-2`, and stop duplicating status chips across Agenda/Inspector.
9. **Mismatched Settings cards & premature red `Revoke link`** (`client/src/pages/Settings.jsx`, `client/src/features/calendar/CalendarFeedCard.jsx`) — `Appearance`, `Time Zone`, and `Your Data` have icon boxes while `Reminders` and `Calendar feed` do not; `Revoke link` renders bright red before any calendar link exists; `Time Zone` `<select>` stretches awkwardly wide. → Unify card header styling across all Settings sections, show/enable `Revoke link` only when a feed link exists, and constrain `<select>` width sensibly.
10. **Curved top-border horns & repeated generic tag icon** (`client/src/pages/MyHabits.jsx`) — `3px` colored `border-t` fades weirdly across `rounded-3xl` corners; 5 of 6 habits repeat the exact same `faTag` icon; bulky 3-button bars dominate cards; uneven card heights when `Not today` badge is absent. → Remove top stripe; use a subtle `8px` category dot (only when category/color exists); consistent card layout & quiet icon/action row.
11. **Stale `August 2026` on Login + duplicate mobile `Sign In` + fake corporate footer** (`client/src/pages/Login.jsx`, `client/src/components/Nav.jsx`, `Home.jsx`, `Register.jsx`, `NotFound.jsx`) — Compute Login's preview month live from browser clock; hide header `Sign In` when already on `/login` (stops double solid button on mobile); replace `HabitFlow Technologies Inc.` with `© 2026 HabitFlow`.
12. **Invisible Home cards on mobile pre-scroll + `3× 401` console spam** (`client/src/pages/Home.jsx`, `client/src/context/AuthContext.jsx`, `client/src/pages/Register.jsx`) — `whileInView` starting at `opacity: 0` leaves a huge dark blank void on mobile before scrolling; every public route logs 3× `401` errors while signed out; `Register.jsx` lacks an in-flight disabled/spinner state on submit. → Ensure Home feature cards are visible (no hidden scroll trap); inspect & stop redundant `/me` retries when logged out (do NOT weaken auth/cookie checks); add `isSubmitting` disabled + spinner guard on Register (per `ui-ux-pro-max` `Submit Button Not Pre-Disabled`).

*Bonus live polish noted:*
- Soften the harsh white auto-focus outline on the `×` close button inside `HabitStreakOverlay.jsx` (keep a clean, accessible `:focus-visible` accent ring — never remove focus visibility!).
- Calm the 3 bright stat colors inside `HabitStreakOverlay.jsx` (`0 days` yellow / `4 days` green / `21%` blue).
- Remove `min-h-[44px]` vertical gap distortion on the inline `Profile` link inside `Privacy.jsx` prose (keep link underline clear and readable).
- Check `/profile` visually after edits (it timed out on `networkidle` during the initial capture).

---

## 4. Rewarding Motion & Micro-Interaction Spec (Framer Motion — Already Installed)

Guided by both **unslop** (quiet chrome, no infinite decorative loops) and **ui-ux-pro-max** (`transform`/`opacity` only, 1–2 focal animations per view, interruptible/cancellable state transitions, never rely on `animationend` for correctness, `<MotionConfig reducedMotion="user">`):

| Moment | Behavior | Implementation Guidance |
| --- | --- | --- |
| **Habit check-in Done** | Checkmark **draws itself** (`pathLength: 0 → 1`), crisp **spring pop** (`scale: 0.96 → 1.04 → 1`, `stiffness: 420, damping: 24`), and a **one-shot soft ring ripple** around the circle. | Triggered strictly on user toggle to `done`; never loops; rapid undo/redo cancels cleanly and sets semantic state immediately. |
| **Streak increment** | Streak figure **rolls/flips up smoothly** (`tabular-nums`) with a subtle accent highlight fading back in ~450ms. | Pure `transform` + `opacity` keyed on streak delta. |
| **Daily progress bar** | Smooth GPU **`scaleX`** glide (`cubic-bezier(0.22, 1, 0.36, 1)`) using `transform-origin: left`. | Zero `width` animation (prevents layout thrashing). Hitting **100% for the day** triggers a calm celebratory toast + subtle one-shot spark burst beside the progress badge. |
| **Streak milestones** (`7d`, `14d`, `30d`, `100d`) | Tasteful **badge reveal + small one-shot radial particle burst** around the streak chip. | Short (~600ms), non-blocking, disabled under `prefers-reduced-motion`. |
| **Neutral Skip (`»`)** | Soft horizontal **settle / nudge** (calm muted tone, no red error shake, no confetti). | Reinforces forgiving domain philosophy. |
| **12-Week Streak Board & 7-Day Strip** | Subtle quick cell stagger on open (`18–25ms` per week column, capped ≤ ~300ms total) + instant hover/focus detail readout. | Never hides data permanently if interrupted. |
| **Segmented tabs & view toggles** | Shared **`layoutId` sliding active pill** on `List/Cards`, `Month/Week/Day/Agenda`, `Overview/Habits`, and `Light/Dark/System`. | Fast `180ms` settle; `exit` faster than `enter`. |
| **Completion Curve (Insights)** | Line draws smoothly (`pathLength: 0 → 1`, ~550ms) on mount/range change + interactive hover/focus dot tooltip. | Crisp full-width SVG; keyboard-focusable points. |
| **Page / dialog entrances** | Soft fade + `6–8px` rise (one shared curve `cubic-bezier(0.22, 1, 0.36, 1)`). | Delete `hf-btn-lively` hover lift, infinite ambient orbs, `animate-pulse` on static dots, `transition-all` (25 hits), and Register's `x: "-100%"` slide. |

---

## 5. Key Verified Guidelines from `ui-ux-pro-max`

- **WCAG 2.2 AA `Focus Not Obscured` (High):** Sticky headers, mobile bottom nav, and overlays must never hide focused controls (`scroll-padding-top` + `scroll-padding-bottom`, dock `AiCoachFab`).
- **`Cancellable State Transitions` (High):** Rapid Done/Skip/Undo taps must remain safe — never gate state updates on `animationend` or `transitionend`.
- **`Excessive Motion` (High) & `Continuous Animation` (Medium):** Animate 1–2 focal elements per view; infinite animations strictly for active loading spinners only.
- **`Compact Label Overflow` & `Chip Collection Reflow` (High):** Use `flex flex-wrap gap-2` for chip groups; for single labels use `whitespace-nowrap`, `min-w-0 truncate`, and `shrink-0` icons; expose full text to pointer, keyboard, and touch users.
- **`Heading Line Balance` (Medium):** Use `text-wrap: balance` + `max-inline-size` on short display headings.
- **Charts (`charts.csv`):** Full-width SVG (<1,000 pts), fill ≤20% opacity, direct labels/summary text, solid vs dashed/dotted differentiation + symbols (never hue alone), keyboard-focusable points.
- **React 19 (`stacks/react.csv`):** Always use stable IDs (`key={habit._id}`, never array index on dynamic lists); avoid blanket manual memoization unless measured.
- **`Submit Button Not Pre-Disabled` (Medium):** Keep submit enabled to show validation errors; disable only while request is in flight with a spinner (add to `Register.jsx`).

---

## 6. Measured Current Codebase Baseline (`client/src`, non-test)

| Signal | Before | Target |
| --- | --- | --- |
| `hf-glass-card` / `hf-glass-strong` | `69` | `0` (solid matte steps + hairlines; blur only on modal backdrop & sticky header) |
| Blur / glow orbs (`blur-[120px]`, `blur-3xl`, `--hf-glow`) | `40` | `0` |
| `hf-btn-lively` bounce class | `67` | `0` (replace with calm hover + `scale(0.98)` press) |
| `font-bold` / `font-extrabold` / `font-black` | `77` (`62 + 15`) | Weights `400` / `500` (`600` rare max) |
| `uppercase tracking-*` | `24` | `0` (sentence case everywhere) |
| Sub-12px text (`9px–11px`) | `80` | Floor `12px` (`11px` only for micro chart ticks) |
| `tabular-nums` | `0` | Applied on all numbers, dates, streaks, percentages |
| `transition-all` | `25` | `0` (explicit properties only) |
| Hardcoded `teal` / `amber` / `rose` classes | `18` | `0` (semantic tokens everywhere) |
| Ad-hoc inline SVGs vs unified icons | `24` inline + `58` FA | `0` ad-hoc inline UI icons (all `lucide-react`) |
| `animate-pulse` on non-live dots | `3` | `0` (keep only on loading skeleton if needed) |
| `italic` emphasis | `1` | `0` |

---

## 7. The 9-Pass Execution Checklist

Complete each pass cleanly across the whole client before starting the next. Commit after every green step on branch `feat/unslop-ui` using Conventional Commits.

- [ ] **Setup:** Create branch `feat/unslop-ui`. Install approved deps (`lucide-react`, `@fontsource/instrument-sans`) after checking current docs. Run baseline `cd client && npm test && npm run lint && npm run build`.
- [ ] **Pass 1 — Spacing:** Snap all heights, gaps, and paddings to 4px grid. Docked `240px` sidebar, `36px` nav rows, `2–4px` gap. Fix `min-h-[38px]` (`MyHabits.jsx`), Inspector button wrap (`Calendar.jsx`), and inline link gap (`Privacy.jsx`). Add `scroll-padding-bottom` for mobile bottom bar.
- [ ] **Pass 2 — Color:** Retune `index.css` to default `teal` + matte Paper/Graphite ramps + 8% hairlines while preserving all 6 palettes. Remove all blur glow orbs & glass-card stacking. Fix all `18` hardcoded `teal`/`amber`/`rose` leaks (including live `/settings` teal checkbox). Soften `Calendar.jsx` missed past days.
- [ ] **Pass 3 — Icons:** Migrate nav, controls, dialogs, and pages to `lucide-react` (`16/18px`, `strokeWidth={1.5}`, uniform `20px` icon column). Remove all `24` ad-hoc inline SVG icons. Remove wand-sparkles icon and stop repeating generic `Tag` icon on uncategorized habits. Keep `aria-hidden="true"` on decorative icons and accessible labels on icon-only buttons.
- [ ] **Pass 4 — Copy:** Rewrite `Home.jsx` hero around forgiving skips, 2-min minimums, and local-time streaks. Remove `MEASURE WHAT MATTERS`, `No credit card required · Instant setup`, exclamation marks, trailing short-string periods, and `Technologies Inc.` → `© 2026 HabitFlow`. Fix `index.html` title (`HabitFlow`). Shorten `Done Today (Click to Undo)` → `Done`. Clarify `Weekly review` vs 30-day window labels.
- [ ] **Pass 5 — Type:** Load `Instrument Sans` only (with `tabular-nums` on figures/dates/counts — NO `JetBrains Mono`). Weights `400 / 500` (`600` max). Convert all `24` uppercase tracked labels to sentence case; fix ALL-CAPS `CommandPalette.jsx` leak. Floor UI text at `12px`. Remove `italic` (`Heatmap.jsx`). Add `text-wrap: balance` on short hero headings.
- [ ] **Pass 6 — Layout:** Dock desktop sidebar flush (no floating void on tall pages). Move `AiCoachFab` into sidebar footer / header utility bar (zero overlap!). Widen content fluidly to `1440px`. Hide duplicate header `Sign In` on `/login`. Cleanly separate `Profile.jsx` (identity) vs `Settings.jsx` (preferences/integrations) with zero removed features. Fix `Calendar.jsx` `Week` header wrapping & `Agenda` duplicate `Due today` badges.
- [ ] **Pass 7 — Details:** Fix nested radii (`16 / 12 / 8 / 6`). Replace giant full-width blue `Complete Today` bars with compact right-aligned actions (`TodayView.jsx`). Remove curved top-border horns (`MyHabits.jsx`). Fix `Insights.jsx` `0%` rings bug, full-width Completion Curve SVG, `5/4` fraction display, and duplicate weekday grid. Unify `Settings.jsx` card headers, constrain `Time Zone` `<select>`, and show/enable `Revoke link` only when a feed exists. Fix `Running`/`Eat` `Due today` mismatch with `scheduleUtils`. Deduplicate `CommandPalette.jsx` routes. Calm `HabitStreakOverlay.jsx` close-button ring & 3 stat colors.
- [ ] **Pass 8 — Visuals:** One flat single-color teal HabitFlow mark across `public/favicon.svg`, `Nav.jsx`, `AppShell.jsx`, and `vite.config.js` manifest. Replace Home & Register's broken floating-dot bar chart with crisp coded Today-card + heatmap preview. Compute `Login.jsx` calendar month live (no hardcoded `August 2026`). Add `isSubmitting` disabled + spinner guard on `Register.jsx`. Fix unnecessary `401` console retries on public routes in `AuthContext.jsx` (without weakening auth/cookie checks).
- [ ] **Pass 9 — Motion (Lively & Rewarding):** Remove infinite orbs, static `animate-pulse` dots, `hf-btn-lively`, `transition-all`, Register's `x: "-100%"` slide, and Home's hidden `whileInView opacity: 0` mobile trap. Implement the Section 4 rewarding animations (checkmark draw + spring pop + one-shot ring ripple, streak counter roll, GPU `scaleX` progress bar + 100% completion celebration, milestone burst, neutral skip settle, `layoutId` sliding tab pills, Completion Curve draw, Streak Board quick cell stagger). All GPU-only, interruptible, and respecting `prefers-reduced-motion`.
- [ ] **Verification & Screenshots:**
  - `cd client && npm run lint && npm test && npm run build`
  - `cd server && npm run lint && npm test` (confirm untouched / green if `AuthContext` touched nothing server-side)
  - `npm run e2e` (update any brittle exact-copy test assertions in `Home.test.jsx`, `DesignSystem.test.jsx`, `Accessibility.test.jsx`, etc.)
  - Capture fresh Playwright screenshots (desktop 1440px & mobile 390px, light & dark, including `/profile`, `/dashboard`, `/habits`, `/calendar` all modes, `/insights`, `/settings`, Command Palette, Streak Overlay, and `/` Home) and confirm 0 broken layouts, 0 overlaps, 0 serious/critical axe violations, and 0 console errors.

---

## 8. Risks & Out of Scope

**Risks:**
- Unit/E2E tests may assert exact old copy (e.g., `"Done Today (Click to Undo)"`, `"Welcome back"`, or `FontAwesome` queries). Update affected assertions alongside the UI change in the same commit.
- Removing `@fortawesome/*` or `@fontsource/poppins` prematurely could break any missed import or test — only uninstall after `rg` confirms zero references and build/tests pass.
- Default palette change from `cobalt` → `teal` affects users with empty `localStorage`; existing users who explicitly selected a palette keep their stored choice.

**Explicitly out of scope:**
- No backend routes, Mongoose schemas, domain streak/schedule/completion rules, or `.env` files modified.
- No features removed or hidden behind paid gates.
- No `git push`, deployment, or database migration without explicit user approval.
- Do not modify `docs/tasks/UNSLOP-PLAN.md` history away — check off items as completed or summarize in PR description.
