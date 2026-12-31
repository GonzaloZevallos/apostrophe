---
status: draft
---
## Goal

Teach the shared phone row, `SlidingRow`, to run its one action when the row is slid all the way, as an option that is off by default. It is part 1 of 2 of GH-2499. It serves the seller who already knows which debtor to collect from and wants to start collecting in one movement, without then aiming at "Collect". No screen turns the option on in this part, so sellers see no change until part 2 turns it on in Customers.

## Acceptance criteria

- With `fullSlide` on, a slide released past 60 % of the row's width, measured from closed and starting from a closed or open row, runs the action exactly once, as a tap does, and the row ends closed.
- A release short of the point runs nothing, and the row rests open or closed as today.
- The action runs 0 times on a release at half the row's width or less, a cancelled touch, a vertical scroll, the Back gesture, a wheel, a trackpad or focus.
- An unavailable action runs 0 times and shows no sign.
- Past the point, the action's icon and word sit right beside the content without covering it. The sign turns on at 60 %, turns off below 55 %, and exists only while a finger is on the row.
- A release always does what the sign shows, also between 55 % and 60 %.
- The sign's move is a short animation, and there is none with reduced motion.
- With two fingers on the row, nothing runs until the last one leaves. After a cancelled touch, the sign does not return until every finger has left and a new touch starts.
- An action that takes focus opens the row to the action's own width.
- The types accept `fullSlide` only when `actions` holds exactly one action.
- Without `fullSlide`, the row's DOM, scroll width and behaviour are as before, and every spec that uses the slide helper passes.
- No screen passes `fullSlide`, and Customers behaves as before.
- The pull request states the result of each of the five browser checks, and all five passed.
- The unit, style and e2e helper changes listed in the request are in place, and `ci-ok` is green.
- `docs/product/sliding-row.md` describes the option and its rules and says that no screen turns it on yet.

## Out of scope

- Turning the option on in Customers or any other screen; part 2 covers Customers.
- A hint or explanation that rows slide, or that a full slide runs the action.
- The full slide on a row with more than one action.
- Recording a Payment from the slide; in part 2 it only does what the "Collect" tap does.
- Sliding on the computer, by wheel or by trackpad.
- Another design if one of the five browser checks fails; the task stops and reports instead.

## Decisions

- Between 55 % and 60 % of the width, the sign decides: a release runs the action if the sign is on and does nothing if it is off.
  - Reason: The sign must not blink under a resting finger, and what is shown must always match what a release does.
- "Half its width or less" is measured from closed, like the point.
  - Reason: A single origin keeps the rule the same for a row that starts open, which needs less finger travel.
- The action's colour fills the space the row leaves before the point too; only the position of the icon and word changes at the point.
  - Reason: The request's geometry paints the whole actions group, so a colour change at the point would not be true.
- With an unavailable action, the row looks and moves as it does without the option, and availability at the moment of release decides.
  - Reason: The request applies the new geometry only while the action is available, and an action that cannot be used must not promise anything.
- The row stays neutral: the option does not know what its action does.
  - Reason: The shared row may hold any action, and the debtor's row is only the reason for the option.
- The real-touch behaviour of the option is proved by the five browser checks, not by a committed browser test.
  - Reason: No screen mounts the option in this part, so a committed browser test would have nothing to open.

## Risks

The design depends on native scroll, snap and sticky behaviour. The five checks prove it in Chromium only, so iOS Safari stays unproved until part 2 is looked at on a phone.
One of the five checks may fail; the task then ends in a report and delivers no option.
The slide helper changes for every spec that uses it, so a mistake there can break tests of screens this task does not touch.

## Screens

none

## Slices

### full-slide-option

#### Acceptance criteria

- The five browser checks ran first on the smallest version of the design, all passed, and their results are in the pull request.
- `SlidingRow` accepts `fullSlide` with exactly one action and runs that action once on a release past the point, leaving the row closed.
- Each case that must not run the action runs it 0 times, and the sign always agrees with what a release does.
- Without `fullSlide`, the row is as before, and no screen passes it.
- The tests listed in the request pass, `docs/product/sliding-row.md` describes the option, and `ci-ok` is green.

#### Risks

- none
