# ParkEase live test report

Date: 23 December 2026
Scope: all backend endpoints through the Gateway, internal endpoints directly, plus a pass through the Angular UI as driver, manager and admin.
Status: **test only. No bug in this report has been fixed and no source file was changed.**

## 1. Summary

| | Count |
|---|---|
| Scripted API checks in the final run of each suite | 371 |
| Passed | 333 |
| Failed | 38 |
| Critical findings | 2 |
| High findings | 6 |
| Medium findings | 12 |
| Low findings, docs and setup | 10 |
| Frontend findings | 10 |

Several failed checks share one cause, and some findings came from the UI, code reading or follow-up checks, so the failed count does not equal the number of findings. Severity is my suggestion.

The main flow works: register, log in, add a vehicle, search, book, pay, check in, check out, cancel, notifications. Payment was confirmed with a locally signed Razorpay webhook, not a real card (see section 9).

**Fix first:** B1 (one driver can block another driver's paid spot), B2 (a new database cannot create lots), then B3 to B8.

## 2. How it was tested

- All 8 services were built (0 errors, 40 warnings) and run locally in Development mode, with Redis and RabbitMQ in Docker and local PostgreSQL.
- Data went into 7 separate databases named `parkease_livetest_*`. Your development databases were only read.
- Emails went to a local mail catcher. No real email was sent.
- Razorpay ran in test mode.
- The booking timeout sweep interval was shortened to 15 seconds. The 15 minute payment window was not changed.
- The UI was the existing production build in `dist/`, because `npm start` does not run on this machine (see D8). It looks current with the last source commit, but it was not rebuilt.
- To get past B2, the `row_version` column was dropped in the test ParkingLot database only.

## 3. Critical

### B1. A refused check-in still takes the spot, and can block another driver

- **Endpoint:** `POST /api/bookings/{id}/checkin`
- **Steps:**
  1. Driver 1 completes a booking on a spot.
  2. Driver 2 books and pays for the same spot. The booking is Confirmed.
  3. Driver 1 calls check-in on the old, completed booking.
- **Expected:** 409, and nothing changes.
- **Actual:** the call is refused, but the spot becomes `Occupied`. Driver 2's check-in then returns 500, although the booking is paid.
- The same happens on your own booking: checking in while it is Pending is refused, and check-in then fails with 500 after payment.
- **Cause:** `BookingService.cs:212`. `CheckInAsync` calls `_spotClient.OccupyAsync` (line 220) before `booking.CheckIn()` validates the status. The call sends no booking id, so Spot cannot check who holds the spot.
- **Suggested fix:** validate the status first, send the booking id to Spot, and have Spot reject an occupy from anyone but the holder.

### B2. Lots cannot be created on a fresh database

- **Endpoint:** `POST /api/v1/lots`
- **Steps:** create an empty ParkingLot database, let the migrations run, create a lot.
- **Expected:** 201.
- **Actual:** 500, PostgreSQL error 23502, null value in column `row_version`.
- **Cause:** `20260424204923_InitialCreate.cs:36` creates `row_version` as NOT NULL. The entity no longer maps it and no migration drops it. The development database no longer has the column, so the problem is hidden there. A new deployment will fail.
- **Related:** `20260425000000_RemoveImageUrls` has no Designer file and is not in the migrations history.
- **Suggested fix:** add a migration that runs `ALTER TABLE parking_lots DROP COLUMN IF EXISTS row_version`.

## 4. High

### B3. Any manager can add spots to another manager's lot

- **Endpoint:** `POST /api/v1/spots`
- **Actual:** 201. The added spot appeared as bookable in the driver UI. Expected 403.
- **Cause:** `SpotService.cs:49`. `CreateAsync` receives `requesterId` but never compares it with `lot.ManagerId`. `BulkCreateAsync` (line 76) should be reviewed too; the cross-manager case was only confirmed for single create. The API docs already mention that this check is missing.
- **Suggested fix:** compare the two ids after `ValidateLotAsync`.

### B4. A lot with a paid booking can be deleted, and its spots stay bookable

- **Endpoint:** `DELETE /api/v1/lots/{id}`
- **Actual:** 200. The lot returns 404, but the paid booking stays Confirmed and the spot stays Reserved. Afterwards, a new booking on the deleted lot's spot was accepted (201). My Bookings shows it as "Booking" with no lot name.
- **Expected:** 409 while active bookings exist, and no booking on a deleted lot.
- **Cause:** `ParkingLotService.cs:133`. `DeleteAsync` checks only ownership.
- **Suggested fix:** refuse while active bookings exist, then remove or disable the lot's spots.

### B5. A closed lot can still be booked

- **Endpoint:** `POST /api/bookings`
- **Actual:** 201 for a spot in a closed lot. The UI hides this, the API does not.
- **Cause:** Booking receives `IsOpen` in `LotDto` but no code in the Booking application layer reads it.
- **Suggested fix:** reject with 409 when `IsOpen` or `IsApproved` is false.

### B6. The per-user rate limit is really a per-IP limit

- **Where:** Gateway, all routes on the default policy.
- **Actual:** a burst from driver 2 gave 100 successes and 30 x 429. Straight after it, driver 1, the admin and an anonymous caller all got 429.
- **Impact:** people behind one office, college or mobile network share one 100-token bucket.
- **Cause:** `ServiceCollectionExtensions.cs:167`. `GetUserOrIp` uses `User.Identity.Name`, but the JWT has no name claim, so it always falls back to the IP.
- **Suggested fix:** use the `sub` claim.

### B7. A deactivated account can keep getting new tokens

- **Endpoint:** `POST /api/v1/auth/refresh` after `DELETE /api/v1/auth/deactivate`
- **Actual:** 200 with new tokens. Expected 401.
- **Cause:** `AuthService.cs:167` does not revoke refresh tokens, and `RefreshTokenAsync` (line 176) does not check whether the user is active.
- **Suggested fix:** do both.

### B8. An idempotency key can return another driver's booking

- **Endpoint:** `POST /api/bookings`
- **Actual:** driver 2 sent a key already used by driver 1 and received driver 1's full booking (201).
- **Impact:** exposes data if a key is reused or guessed. Random UUID keys make this unlikely, but the API should not rely on that.
- **Cause:** `BookingService.cs:67` and `BookingRepository.cs:55` look up by key only.
- **Suggested fix:** look up by driver id and key, with a unique index on both.

## 5. Medium

| ID | Finding | Actual | Expected | Where |
|---|---|---|---|---|
| B9 | Parallel requests with the same idempotency key | Some return 500, e.g. `500,201,500,500,201`. No duplicate booking in the burst where ids were compared | Same booking for all | `BookingService.cs:60` |
| B10 | Lot availability counter drifts when a manager saves the lot while bookings change | The invariant (available + held spots) moved in 2 of 8 rounds under a constant stream of edits. It stayed correct in 4 of 4 rounds without edits | Counter always matches | `ParkingLotRepository.cs:100` saves the whole row; the lot has no concurrency token |
| B11 | Free spot (price 0) | Booking accepted, then cancelled with `PaymentFailed`, because Razorpay rejects the amount | Confirm without payment, or do not allow price 0 | Booking and Payment |
| B12 | Check-in twice | 500 | 409 | Spot error not mapped, `SpotGrpcService.cs:47` |
| B13 | Duplicate spot number, single or bulk | 500 | 409 | `SpotService.cs:49` and `:76` |
| B14 | Deleting a vehicle with `confirm=true` | The warning says the booking will be cancelled, but it stays Pending | Cancel it, or change the text | `VehicleService.cs:86` |
| B15 | Login shows account state before checking the password | A pending manager with a wrong password gets "pending admin approval" | Same 401 as any wrong password | `AuthService.cs:40` |
| B16 | Same vehicle booked on two spots at the same time | 201 | 409, or confirm this is intended | Booking create |
| B17 | Google sign-in with an invalid code | 500 | 400 or 401 | Auth, `oauth/google` |
| B18 | `profilePicUrl` accepts `javascript:alert(1)` | 200 | 422, allow only http and https | Auth, profile update |
| B19 | `totalSpots` is not enforced | 8 more spots accepted beyond a total of 10. `availableSpots` starts from the declared total, not the real spots | Reject, or calculate from real spots | Spot and ParkingLot |
| B20 | Vulnerable packages | AutoMapper 16.1.1 (high, GHSA-gpwp-5797-mjff), MailKit 4.7.1.1 (moderate, GHSA-9j88-vvj5-vhgr) | Upgrade | NuGet warnings during build |

## 6. Low, docs and setup

| ID | Finding |
|---|---|
| D1 | The vehicle API rejects the documented text values for `vehicleType` with 422 and accepts only 0, 1, 2. The error also shows an internal type name. The frontend already sends numbers, so the UI works. |
| D2 | A lot address that cannot be found returns 409. The docs say 400. |
| D3 | `GET /api/v1/lots/nearby` accepts latitude 999, missing coordinates and a negative radius, and returns 200 with an empty list. |
| D4 | A lot with a closing time before its opening time is accepted. This may be intended for overnight lots. Please confirm. |
| D5 | `POST /api/bookings/{id}/cancel` without a body returns 415 in a different shape from the standard response. |
| D6 | In Development mode, 500 responses from most services show database and exception details. The code returns a generic message in production. That was read in code, not run. |
| D7 | Any manager can read the payment of any booking, and a suspended user's access token works until it expires. Both are documented. Listed as a privacy reminder. |
| D8 | `npm start` fails with the installed Node 22.22.0. Angular CLI needs 22.22.3 or later, 24.15 or later, or 26. |
| D9 | The development databases for Auth, Spot and Booking are behind on migrations. The services apply them at the next start. |
| D10 | A payment request that is queued or refused by the concurrency limit seems to use 2 tokens of the general rate limit instead of 1. 40 parallel requests used 70 tokens, which matches 10 at 1 token and 30 at 2. The cause was not confirmed in code. |

## 7. Frontend

| ID | Severity | Finding | Where |
|---|---|---|---|
| F1 | High | At 375 px the lots page is hard to use. The search results stay in 3 columns, so cards overlap and text is cut off. The location banner squeezes its text into a narrow column and "Dismiss" touches the edge. | `driver-lots.html:115` and `:191` (`grid-cols-3` with no mobile size) |
| F2 | Medium | At 375 px the buttons on My Lots run outside the card and "Edit" cannot be seen. | `manager-lots.html`, around line 99 |
| F3 | Medium | The vehicle dropdown is wider than the summary card. It sticks out about 11 px at 1024 px wide, and about 60 px past the Continue button at 375 px, where it reaches the screen edge. | `driver-lot-detail.html:174` |
| F4 | Medium | Bulk create shows "Two Wheeler" on a new row, but the spot is saved as Four Wheeler. Confirmed by creating one. | `manager-bulk-create-spots.html:81`. `[value]` on the select is set before its options exist. Use `[selected]` on the options, as other pages do |
| F5 | Medium | After bulk create, the spots page opens on the manager's first lot, not the lot just changed. If the first lot is empty it says "This lot has no spots yet". A `lotId` in the URL is ignored. | `manager-spots.ts:94` |
| F6 | Medium | Booking detail does not refresh while Pending. About 20 seconds after payment was confirmed it still showed "Pay now", until a reload. | booking detail page |
| F7 | Medium | White spot labels on green tiles have a contrast of 2.22:1. WCAG AA needs 4.5:1. | lot detail spot tiles |
| F8 | Low | A design label, "MANAGER - CREATE / EDIT LOT", shows above the navigation bar. | `manager-lot-form.html:2` |
| F9 | Low | Razorpay checkout opens with no phone or email filled in. | `payment-checkout.service.ts:51` |
| F10 | Low | The browser tab says "ParkeaseFrontend" on every page. | `src/index.html:5` |

## 8. What passed

- **Auth:** registration and validation, login, token refresh and rotation, logout, change password, forgot and reset password (single use, older links cancelled, 3 per hour).
- **Admin:** approve and reject managers, suspend, reactivate and delete users, approve and reject lots.
- **Access control:** 401 and 403 role checks, ownership on edit and delete, tampered and unsigned JWTs rejected.
- **Internal endpoints:** 401 without the key, 404 through the Gateway.
- **Lots, spots, vehicles:** create, edit, delete, search, nearby, open and close, atomic bulk create, plate validation.
- **Booking:** changed prices, wrong lot, wrong vehicle type and bad times are rejected. Two drivers racing for one spot leaves exactly one holder.
- **Full flow:** create, pay by webhook, Confirmed, check in, check out, Completed, spot released.
- **Unpaid booking:** cancelled as `PaymentTimeout` within a minute of its deadline, payment voided, spot released.
- **Payments:** webhook signature, amount and duplicate checks. A late payment does not revive a cancelled booking.
- **Notifications:** created for each step, with no failed emails to the local catcher.
- **Gateway:** CORS, login limit (5 per minute), password reset limit, token refill rate, payment concurrency limit (16 of 40 parallel requests passed, the rest got 429).
- **UI:** login, booking, check-in and check-out, vehicles, notifications, profile, forgot and reset password (the token is removed from the address bar), manager and admin pages, 403, 404 and "booking not found" pages.
- **Speed:** median response 7 ms, 95th percentile 151 ms, on this machine with little data.

## 9. Not tested

| Item | Why |
|---|---|
| Real test-card payment, successful `POST /api/payments/verify`, and a real refund | Razorpay checkout asks for a valid phone number and refused dummy ones. **Please do this step yourself.** Refund was tested only up to a safe failure, using a fake payment id. |
| Successful Google sign-in | Needs a real Google account |
| Real email delivery | Emails were caught locally on purpose |
| Tablet width, other browsers, screen readers, load testing | Outside this run. Only some pages were checked at 375 px |

## 10. Test data left on this machine

- PostgreSQL databases: `parkease_livetest_auth`, `_parkinglot`, `_spot`, `_vehicle`, `_booking`, `_payment`, `_notification`. Useful for reproducing the bugs, safe to drop afterwards.
- Docker containers: `parkease-redis` and `parkease-rabbitmq`.
