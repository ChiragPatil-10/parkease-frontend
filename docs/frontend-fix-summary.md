# Frontend fix summary

| | Count |
|---|---|
| Bugs found | 20 |
| Implemented, waiting for unit tests and merge | 17 |
| Waiting for a decision | 3 |
| Merged | 0 |

| Check | Result |
|---|---|
| Angular type check, code and templates | Passed on every branch and on all branches together |
| Angular type check, unit tests | Passed on every branch and on all branches together |
| `npm test` | Not run |
| `npm run build` | Not run |

Unit tests cannot run on this computer: Angular CLI 22.1.7 needs Node 22.22.3 or newer (or 24.15, or 26) and Node 22.22.0 is installed.

## Visible design changes

- Spot numbers on coloured tiles are now dark instead of white (FE-007). No new colour was added.
- Error text in red boxes and green labels are one shade darker (FE-015).

## Contrast

| Text | Background | Ratio | AA |
|---|---|---|---|
| Ink | Green tile | 7.83:1 | Pass |
| Ink | Amber tile | 9.88:1 | Pass |
| Ink | Red tile | 4.56:1 | Pass |
| Red 700 | Red 50 | 5.88:1 | Pass |
| Green 700 | Card | 4.94:1 | Pass |

## Next step

1. Update Node.
2. Run `npm test` and `npm run build` on each branch.
3. Merge the branches that pass into `develop`.

Live tests are listed in the backend repository: [deferred-live-testing.md](https://github.com/ChiragPatil-10/parkease-backend/blob/dev/docs/deferred-live-testing.md).
