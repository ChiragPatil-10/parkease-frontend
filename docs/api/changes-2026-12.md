# API changes, December 2026

These changes came with the technical audit work. Where another file in this folder says something else, this file is right.

## Sign-in session

| Before | Now |
|---|---|
| `data.refreshToken` in the answers of login, driver registration, Google sign-in and refresh | Not in the JSON. It is the cookie `parkease_refresh` (HttpOnly, Secure, SameSite=Strict, path `/api/v1/auth`) |
| `POST /api/v1/auth/refresh` and `/logout` with `{ "refreshToken": "..." }` | No body. Send both with `withCredentials: true` |
| Access token good for 60 minutes | 15 minutes |

`data` of a sign-in or refresh is `{ accessToken, expiresAt, user }`.

- `refresh`: 401 when there is no session or it has ended; the cookie is removed. Every refresh replaces the cookie. The old one still works for 30 seconds, for two tabs at the same moment. Later use ends the whole session.
- `logout`: always 200, also without a session. Ends the session on the server.
- Both answer 403 when the `Origin` header is not on the Gateway's list.
- A suspended user's access token works for at most 15 more minutes.
- `login`: 429 with `Retry-After` after 10 wrong passwords for one email in 15 minutes, on top of the limit per IP.
- Passwords: at most 72 bytes. 422 `"Password must be at most 72 characters."`

## Bookings

`GET /api/bookings/my` is paged.

| Query | Default | Rules |
|---|---|---|
| `page` | 1 | Below 1 becomes 1 |
| `pageSize` | 20 | 1 to 50 |
| `status` | none | A booking status; anything else gives 400 |

The answer is still a plain array, newest first, with no total. A full page means there may be another one.

## Parking lots and spots

- `GET /api/v1/lots/{id}`: 404 for a lot that is not approved, except for its manager and admins.
- `approvalFeedback` is `null` in search results and for everyone but the lot's manager and admins.
- `POST /api/v1/spots/bulk`: at most 200 spots per request, else 422.
- Creating or changing a lot gives 503 when the address lookup does not answer. Trying again later works.

## Limits at the Gateway

| Routes | Limit |
|---|---|
| Lot search and nearby | 60 per minute |
| `/api/payments/*` | Counted per user, no longer shared by everyone |
