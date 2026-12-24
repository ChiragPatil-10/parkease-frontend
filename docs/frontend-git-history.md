# Frontend Git history

Repository: `ChiragPatil-10/parkease-frontend`. The integration branch here is `develop`. There is no `dev` branch, and none was created.

All fix branches start from `develop` at 3886c30. Author: Chirag Patil. Date: 24 December 2026.

| Branch | Bugs | Commit | Pushed | Merged |
|---|---|---|---|---|
| `fix/phone-layout` | FE-001, FE-002, FE-003, FE-011 | 9f47523 | Yes | No |
| `fix/manager-spots-lot-selection` | FE-005, FE-010 | 426ea9b | Yes | No |
| `fix/bulk-create-dropdowns` | FE-004 | 7d0855b | Yes | No |
| `fix/pending-booking-refresh` | FE-006 | 873c705 | Yes | No |
| `fix/show-refusal-reasons` | FE-014, FE-016 | 8d598b5 | Yes | No |
| `fix/text-contrast` | FE-007, FE-015 | a7380fb | Yes | No |
| `fix/location-timeout` | FE-012 | e466765 | Yes | No |
| `fix/approval-queue-last-page` | FE-013 | e24454f | Yes | No |
| `fix/ui-wording` | FE-008, FE-009, FE-017 | 49fa98f | Yes | No |
| `docs/frontend-audit` | These documents | This commit | Yes | No |

**Why nothing is merged:** Unit tests cannot run on this computer: Angular CLI 22.1.7 needs Node 22.22.3 or newer (or 24.15, or 26) and Node 22.22.0 is installed. Unverified changes are not merged.

**Merge check:** all nine fix branches were merged together in a temporary checkout. There were no conflicts and the type check passed. That checkout was not kept.
