# Frontend Git history

Repository: `ChiragPatil-10/parkease-frontend`. The integration branch here is `develop`. There is no `dev` branch, and none was created.

All fix branches start from `develop` at 3886c30. Author: Chirag Patil. Date: 24 December 2026.

| Branch | Bugs | Commit | Merge | Tests passed after merge |
|---|---|---|---|---|
| `fix/phone-layout` | FE-001, FE-002, FE-003, FE-011 | 9f47523 | 27e4247 | 1034 |
| `fix/manager-spots-lot-selection` | FE-005, FE-010 | 4086558 | 409bb65 | 1032 |
| `fix/bulk-create-dropdowns` | FE-004 | 7d0855b | 0a195c3 | 1035 |
| `fix/pending-booking-refresh` | FE-006 | 873c705 | 3553fe5 | 1038 |
| `fix/show-refusal-reasons` | FE-014, FE-016 | 8d598b5 | 63b52af | 1039 |
| `fix/text-contrast` | FE-007, FE-015 | a7380fb | 471d669 | 1039 |
| `fix/location-timeout` | FE-012 | e466765 | 7713ee8 | 1040 |
| `fix/approval-queue-last-page` | FE-013 | e24454f | 7849f65 | 1041 |
| `fix/ui-wording` | FE-008, FE-009, FE-017 | 49fa98f | a589151 | 1041 |
| `docs/frontend-audit` | These documents | This commit | See `git log develop` | Documentation only |

After the decisions PD-01 to PD-16, from `develop` at b60dcf4:

| Branch | Decisions and bugs | Commit | Merge | Tests passed on the branch |
|---|---|---|---|---|
| `fix/lot-form-rules` | PD-01, PD-04, PD-06, PD-14 (FE-018) | 18957c3 | 7266b37 | 1045 |
| `fix/vehicle-delete-refusal` | PD-02 | 4d47421 | 641e18c | 1042 |
| `fix/no-show-text` | PD-09, PD-10 | 5fc8d29 | a731b53 | 1047 |
| `feat/payment-prefill` | PD-15 (FE-019) | 2111159 | 8e59456 | 1043 |
| `fix/remove-mock-map` | PD-16 (FE-020) | 82eca78 | 2e93a54 | 1039 |
| `docs/decision-results` | These documents | This commit | See `git log develop` | Documentation only |

These five were tested one by one, merged, and then tested together: 1052 tests and the production build passed.

All branches are pushed. For the first group the full unit test suite ran after each merge, and the production build passed after the last one. Merges had no conflicts. Nothing was force pushed or deleted, and nothing was merged into `main`.

The branch `fix/manager-spots-lot-selection` has a second commit, 4086558. It corrects the setup of one new test that failed on its first run. The page code did not change.
