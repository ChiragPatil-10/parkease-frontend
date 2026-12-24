# Frontend bug report

Sources: the live test of 23 December 2026 and a code audit on 24 December 2026.

| Severity | Count |
|---|---|
| High | 1 |
| Medium | 10 |
| Low | 9 |
| **Total** | **20** |

**No fix is confirmed yet.** Unit tests cannot run on this computer: Angular CLI 22.1.7 needs Node 22.22.3 or newer (or 24.15, or 26) and Node 22.22.0 is installed. The code, templates and tests pass the Angular type check.

## Overview

| ID | Severity | Page | Problem | Status |
|---|---|---|---|---|
| FE-001 | High | Find lots (driver) | City results and the location banner are squeezed on phones. | Implemented on its branch, not merged |
| FE-002 | Medium | My Lots (manager) | Lot buttons run past the card on phones. | Implemented on its branch, not merged |
| FE-003 | Medium | Lot detail (driver) | The vehicle dropdown is wider than the summary card. | Implemented on its branch, not merged |
| FE-004 | Medium | Bulk create spots (manager) | The vehicle type dropdown can show a different value from the one that is sent. | Implemented on its branch, not merged |
| FE-005 | Medium | Spots (manager) | After bulk create the page opens the first lot, not the one just edited. | Implemented on its branch, not merged |
| FE-006 | Medium | Booking detail (driver) | A booking that waits for payment never updates by itself. | Implemented on its branch, not merged |
| FE-007 | Medium | Lot detail, Spots | White spot numbers are hard to read on the coloured tiles. | Implemented on its branch, not merged |
| FE-008 | Low | Create and edit lot (manager) | A design label is shown above the page. | Implemented on its branch, not merged |
| FE-009 | Low | All pages | The browser tab says "ParkeaseFrontend". | Implemented on its branch, not merged |
| FE-010 | Medium | Spots (manager) | Another lot's spots can appear after switching lots. | Implemented on its branch, not merged |
| FE-011 | Low | Spots (manager) | Spot tiles are too narrow on phones. | Implemented on its branch, not merged |
| FE-012 | Medium | Find lots (driver) | The page can stay on "Checking location access" forever. | Implemented on its branch, not merged |
| FE-013 | Low | Approval queue (admin) | The queue looks empty after the last item on a later page is handled. | Implemented on its branch, not merged |
| FE-014 | Medium | Booking review (driver) | The reason for a refused booking is hidden. | Implemented on its branch, not merged |
| FE-015 | Low | 13 pages and dialogs with error boxes, Find lots | Some error and status text is below AA contrast. | Implemented on its branch, not merged |
| FE-016 | Low | Register driver, Register manager | A refused registration only says "Validation failed." | Implemented on its branch, not merged |
| FE-017 | Low | Find lots, Lot detail | Wrong plural for one item. | Implemented on its branch, not merged |
| FE-018 | Medium | Manager pages | A manager who acts on another manager's lot is logged out. | Pending decision PD-14 |
| FE-019 | Low | Payment window | Name, email and phone are not filled in the Razorpay window. | Pending decision PD-15 |
| FE-020 | Low | Find lots (driver) | The map shows fixed, made-up markers. | Pending decision PD-16 |

## Details

### FE-001: City results and the location banner are squeezed on phones.

- **Page or feature:** Find lots (driver)
- **Component or file:** `driver-lots.html`
- **Severity:** High
- **Source:** Live test F1
- **Root cause:** The grid always had three columns and the banner always sat in one row.
- **Expected:** One card per row on phones.
- **Actual:** Unreadable narrow cards at 375 px.
- **Proposed solution:** One column on phones, two from `sm`, three from `lg`. The banner stacks below `sm`.
- **Fix status:** Implemented on its branch, not merged
- **Automated verification:** Type check passed. Unit tests written or updated, not run.
- **Branch:** `fix/phone-layout`

### FE-002: Lot buttons run past the card on phones.

- **Page or feature:** My Lots (manager)
- **Component or file:** `manager-lots.html`
- **Severity:** Medium
- **Source:** Live test F2
- **Root cause:** The button group could not shrink, so it never wrapped.
- **Expected:** Buttons wrap inside the card.
- **Actual:** Buttons overflow at 375 px.
- **Proposed solution:** Stop shrinking only from `sm` upwards.
- **Fix status:** Implemented on its branch, not merged
- **Automated verification:** Type check passed. Unit tests written or updated, not run.
- **Branch:** `fix/phone-layout`

### FE-003: The vehicle dropdown is wider than the summary card.

- **Page or feature:** Lot detail (driver)
- **Component or file:** `driver-lot-detail.html`
- **Severity:** Medium
- **Source:** Live test F3
- **Root cause:** A flex child without `min-w-0` cannot become narrower than its longest option.
- **Expected:** It stays inside.
- **Actual:** The dropdown sticks out of the card.
- **Proposed solution:** Add `min-w-0` to the value cell.
- **Fix status:** Implemented on its branch, not merged
- **Automated verification:** Type check passed. Unit tests written or updated, not run.
- **Branch:** `fix/phone-layout`

### FE-004: The vehicle type dropdown can show a different value from the one that is sent.

- **Page or feature:** Bulk create spots (manager)
- **Component or file:** `manager-bulk-create-spots.html`
- **Severity:** Medium
- **Source:** Live test F4
- **Root cause:** `[value]` on a select is applied before its options exist.
- **Expected:** The dropdown shows what will be sent.
- **Actual:** Shows Two Wheeler, sends Four Wheeler.
- **Proposed solution:** Mark the chosen option with `[selected]`.
- **Fix status:** Implemented on its branch, not merged
- **Automated verification:** Type check passed. Unit tests written or updated, not run.
- **Branch:** `fix/bulk-create-dropdowns`

### FE-005: After bulk create the page opens the first lot, not the one just edited.

- **Page or feature:** Spots (manager)
- **Component or file:** `ManagerSpots.loadLots`, `ManagerBulkCreateSpots.onSubmit`, `onCancel`
- **Severity:** Medium
- **Source:** Live test F5
- **Root cause:** The page ignored `lotId` in the URL and bulk create did not send it.
- **Expected:** The same lot opens again.
- **Actual:** The new spots seem to be missing.
- **Proposed solution:** Read `?lotId=` and send it from bulk create.
- **Fix status:** Implemented on its branch, not merged
- **Automated verification:** Type check passed. Unit tests written or updated, not run.
- **Branch:** `fix/manager-spots-lot-selection`

### FE-006: A booking that waits for payment never updates by itself.

- **Page or feature:** Booking detail (driver)
- **Component or file:** `driver-booking-detail.ts`
- **Severity:** Medium
- **Source:** Live test F6
- **Root cause:** The page loaded the booking once and only counted down.
- **Expected:** The new status appears without a reload.
- **Actual:** Pay and Cancel stay after the server has cancelled the booking.
- **Proposed solution:** Read the booking again every 10 seconds while it is Pending, except while the driver is paying or cancelling.
- **Fix status:** Implemented on its branch, not merged
- **Automated verification:** Type check passed. Unit tests written or updated, not run.
- **Branch:** `fix/pending-booking-refresh`

### FE-007: White spot numbers are hard to read on the coloured tiles.

- **Page or feature:** Lot detail, Spots
- **Component or file:** `driver-lot-detail.html`, `manager-spots.html`
- **Severity:** Medium
- **Source:** Live test F7
- **Root cause:** White on green is 2.22:1, on amber 1.76:1 and on red 3.82:1. AA needs 4.5:1.
- **Expected:** At least 4.5:1.
- **Actual:** Fails WCAG AA.
- **Proposed solution:** Use the existing `ink` colour: 7.83:1, 9.88:1 and 4.56:1.
- **Fix status:** Implemented on its branch, not merged
- **Automated verification:** Type check passed. Unit tests written or updated, not run.
- **Branch:** `fix/text-contrast`

### FE-008: A design label is shown above the page.

- **Page or feature:** Create and edit lot (manager)
- **Component or file:** `manager-lot-form.html`
- **Severity:** Low
- **Source:** Live test F8
- **Root cause:** Text copied from the design file.
- **Expected:** Not shown.
- **Actual:** "MANAGER - CREATE / EDIT LOT" is visible.
- **Proposed solution:** Remove it.
- **Fix status:** Implemented on its branch, not merged
- **Automated verification:** Type check passed. Unit tests written or updated, not run.
- **Branch:** `fix/ui-wording`

### FE-009: The browser tab says "ParkeaseFrontend".

- **Page or feature:** All pages
- **Component or file:** `src/index.html`
- **Severity:** Low
- **Source:** Live test F10
- **Root cause:** Default title from the project setup.
- **Expected:** "ParkEase".
- **Actual:** Wrong name.
- **Proposed solution:** Change the title.
- **Fix status:** Implemented on its branch, not merged
- **Automated verification:** Type check passed. No test covers the page title.
- **Branch:** `fix/ui-wording`

### FE-010: Another lot's spots can appear after switching lots.

- **Page or feature:** Spots (manager)
- **Component or file:** `ManagerSpots.loadSpots`
- **Severity:** Medium
- **Source:** Code audit
- **Root cause:** Late answers were not ignored, and the old spots stayed when the new load failed.
- **Expected:** Only the selected lot's spots, or an error.
- **Actual:** Lot A's spots under lot B's name, or "This lot has no spots yet" after an error.
- **Proposed solution:** Ignore old answers, clear the grid on a switch, and hide the empty text after an error.
- **Fix status:** Implemented on its branch, not merged
- **Automated verification:** Type check passed. Unit tests written or updated, not run.
- **Branch:** `fix/manager-spots-lot-selection`

### FE-011: Spot tiles are too narrow on phones.

- **Page or feature:** Spots (manager)
- **Component or file:** `manager-spots.html`
- **Severity:** Low
- **Source:** Code audit
- **Root cause:** The grid always had eight columns, about 28 px each at 375 px.
- **Expected:** Numbers fit.
- **Actual:** Spot numbers do not fit their tile.
- **Proposed solution:** Four columns on phones, eight from `sm`.
- **Fix status:** Implemented on its branch, not merged
- **Automated verification:** Type check passed. Unit tests written or updated, not run.
- **Branch:** `fix/phone-layout`

### FE-012: The page can stay on "Checking location access" forever.

- **Page or feature:** Find lots (driver)
- **Component or file:** `DriverLots.getPosition`
- **Severity:** Medium
- **Source:** Code audit
- **Root cause:** The position request had no time limit.
- **Expected:** City search appears after a short wait.
- **Actual:** No results and no city search if the device never gets a position.
- **Proposed solution:** Add a 10 second limit. The existing fallback then runs.
- **Fix status:** Implemented on its branch, not merged
- **Automated verification:** Type check passed. Unit tests written or updated, not run.
- **Branch:** `fix/location-timeout`

### FE-013: The queue looks empty after the last item on a later page is handled.

- **Page or feature:** Approval queue (admin)
- **Component or file:** `AdminApprovalQueue.loadApplications`
- **Severity:** Low
- **Source:** Code audit
- **Root cause:** The page reloaded a page number that no longer exists.
- **Expected:** The last existing page.
- **Actual:** Empty list although applications remain.
- **Proposed solution:** Load the last page instead, as the users and lots pages already do.
- **Fix status:** Implemented on its branch, not merged
- **Automated verification:** Type check passed. Unit tests written or updated, not run.
- **Branch:** `fix/approval-queue-last-page`

### FE-014: The reason for a refused booking is hidden.

- **Page or feature:** Booking review (driver)
- **Component or file:** `DriverBookingReview.handleError`
- **Severity:** Medium
- **Source:** Code audit
- **Root cause:** Every 409 except "spot not available" became a general error with Try again.
- **Expected:** The server's reason.
- **Actual:** "Something went wrong" when the lot is closed or the vehicle is not active.
- **Proposed solution:** Show the 409 message and a link back to the spots.
- **Fix status:** Implemented on its branch, not merged
- **Automated verification:** Type check passed. Unit tests written or updated, not run.
- **Branch:** `fix/show-refusal-reasons`

### FE-015: Some error and status text is below AA contrast.

- **Page or feature:** 13 pages and dialogs with error boxes, Find lots
- **Component or file:** `text-red-600` on `bg-red-50`, `text-green-600` on cards
- **Severity:** Low
- **Source:** Code audit
- **Root cause:** Red 600 on red 50 is 4.36:1. Green 600 on white is 3.22:1.
- **Expected:** At least 4.5:1.
- **Actual:** Fails WCAG AA.
- **Proposed solution:** Red 700 (5.88:1) and green 700 (4.94:1).
- **Fix status:** Implemented on its branch, not merged
- **Automated verification:** Type check passed. Unit tests written or updated, not run.
- **Branch:** `fix/text-contrast`

### FE-016: A refused registration only says "Validation failed."

- **Page or feature:** Register driver, Register manager
- **Component or file:** `resolveErrorMessage` in both pages
- **Severity:** Low
- **Source:** Code audit
- **Root cause:** The page read the top message, but the reason is in the field errors.
- **Expected:** The field's message.
- **Actual:** For example a name over 100 characters gives no hint.
- **Proposed solution:** Show the first field message.
- **Fix status:** Implemented on its branch, not merged
- **Automated verification:** Type check passed. Unit tests written or updated, not run.
- **Branch:** `fix/show-refusal-reasons`

### FE-017: Wrong plural for one item.

- **Page or feature:** Find lots, Lot detail
- **Component or file:** `driver-lots.html`, `driver-lot-detail.html`
- **Severity:** Low
- **Source:** Code audit
- **Root cause:** Fixed plural text.
- **Expected:** "1 LOT IN", "1 hr".
- **Actual:** "1 LOTS IN", "1 hrs".
- **Proposed solution:** Choose the word by the count.
- **Fix status:** Implemented on its branch, not merged
- **Automated verification:** Type check passed. Unit tests written or updated, not run.
- **Branch:** `fix/ui-wording`

### FE-018: A manager who acts on another manager's lot is logged out.

- **Page or feature:** Manager pages
- **Component or file:** 401 handling in the manager pages
- **Severity:** Medium
- **Source:** Code audit
- **Root cause:** The backend answers 401 for "not the owner". The pages read 401 as an expired session. Found by reading the code.
- **Expected:** A "not allowed" message.
- **Actual:** Session cleared, login page.
- **Proposed solution:** Depends on the API contract.
- **Fix status:** Pending decision PD-14
- **Automated verification:** Not applicable yet
- **Branch:** None

### FE-019: Name, email and phone are not filled in the Razorpay window.

- **Page or feature:** Payment window
- **Component or file:** `PaymentCheckoutService.openCheckout`
- **Severity:** Low
- **Source:** Live test F9
- **Root cause:** `prefill` is sent empty.
- **Expected:** To be decided.
- **Actual:** The driver types them again.
- **Proposed solution:** Depends on whether the data may be shared.
- **Fix status:** Pending decision PD-15
- **Automated verification:** Not applicable yet
- **Branch:** None

### FE-020: The map shows fixed, made-up markers.

- **Page or feature:** Find lots (driver)
- **Component or file:** `MAP_MARKERS` in `driver-lots.ts`
- **Severity:** Low
- **Source:** Code audit
- **Root cause:** The map is a placeholder, marked as an open design decision in the code. It also uses the only page colour outside the theme tokens (`#ddd8cd`).
- **Expected:** To be decided.
- **Actual:** Markers do not match real lots.
- **Proposed solution:** Depends on the map design.
- **Fix status:** Pending decision PD-16
- **Automated verification:** Not applicable yet
- **Branch:** None

## Checked and not counted as bugs

- "Add single spot" and "Add floor" are marked as not available yet. Their pages have not been built.
- The session ends when the access token expires. The refresh token is stored but not used. This is how login was built, so it is noted, not changed.
