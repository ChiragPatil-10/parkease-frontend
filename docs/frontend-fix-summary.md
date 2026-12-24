# Frontend fix summary

| | Count |
|---|---|
| Bugs found | 20 |
| Fixed and merged into `develop` | 20 |
| Waiting for a decision | 0 |

| Check | Result |
|---|---|
| Angular type check, code and templates | Passed on every branch and on all branches together |
| Angular type check, unit tests | Passed on every branch and on all branches together |
| `npm test` after the last merge | 1052 passed, 0 failed |
| `npm run build` | Passed |

Node 22.24.0 was used. Angular CLI 22.1.7 needs 22.22.3 or newer.

## Visible design changes

- Spot numbers on coloured tiles are now dark instead of white (FE-007). No new colour was added.
- Error text in red boxes and green labels are one shade darker (FE-015).

- The number of spots is no longer typed in the lot form. My Lots shows the real count, or "No spots added yet" (PD-06).
- Deleting a vehicle with an active booking shows the reason and a Close button. "Delete anyway" is gone (PD-02).
- Booking review and Booking detail state the no-show rule and the check-in deadline (PD-09).
- The pay pages say that contact details are shared with Razorpay (PD-15).
- The drawn map with made-up markers is gone from Find lots. Nearby lots use the full page (PD-16).

No new colour was added.

## Contrast

| Text | Background | Ratio | AA |
|---|---|---|---|
| Ink | Green tile | 7.83:1 | Pass |
| Ink | Amber tile | 9.88:1 | Pass |
| Ink | Red tile | 4.56:1 | Pass |
| Red 700 | Red 50 | 5.88:1 | Pass |
| Green 700 | Card | 4.94:1 | Pass |
| Muted (new notes) | Card | 6.13:1 | Pass |
| Muted (new notes) | Surface | 4.93:1 | Pass |

## Next step

Nothing has been live tested since the fixes. Live tests are listed in the backend repository: [deferred-live-testing.md](https://github.com/ChiragPatil-10/parkease-backend/blob/dev/docs/deferred-live-testing.md).
