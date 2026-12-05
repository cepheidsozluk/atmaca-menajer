# Atmaca Menajer Security Specification

## Data Invariants
1. A `/users/{userId}` cloud save document belongs strictly to `request.auth.uid == userId`, requires `email_verified == true`, and forbids reading or listing by any other user.
2. `ownerUid` and `createdAt` are immutable after document creation.
3. All string fields enforce bounded `.size()` limits and regex ID validation (`^[a-zA-Z0-9_\-]+$`).
4. Timestamps (`createdAt`, `updatedAt`) must strictly equal `request.time`.
5. Public league entries at `/teams/{teamId}` contain zero PII (`name`, `ovr`, `leagueTier`, `leagueGroup`, `ownerUid`, timestamps only) and can only be written by `teamId == request.auth.uid`.
6. Economy & Squad Integrity: `ovr` is strictly an integer in `[0, 115]`; `save.ap` is an integer in `[0, 250000]` (initial creation capped at `25000`, single-update growth capped at `+5000`); `save.off` is in `[0, 365]`; lineups (`lu`, `kupaLu`) hold exactly 11 slots; `cards`, `dupes`, and `merges` are bounded to `<= 100` entries; `legendShards` is in `[0, 5]` and `unlockedPresetSlots` is in `[1, 3]`.

## Dirty Dozen Test Payloads (Expected: PERMISSION_DENIED)
1. Unauthenticated read/write to `/users/uid1`.
2. User A attempting `get` on `/users/uidB`.
3. User A attempting `list` on `/users`.
4. Creating `/users/uidA` with `ownerUid: "uidB"`.
5. Creating `/users/uidA` with an unexpected shadow field `isAdmin: true`.
6. Creating `/users/uidA` with unverified email (`email_verified: false`).
7. Updating `/users/uidA` attempting to mutate immutable `createdAt` or `ownerUid`.
8. Creating `/users/uidA` with a 1000-character `clubName`.
9. Creating `/users/uidA` with client-forged `updatedAt` != `request.time`.
10. Creating `/teams/uidB` while signed in as `uidA`.
11. Updating `/teams/uidA` with out-of-range `leagueTier: 99` or `ovr: 200`.
12. Creating `/users/uidA` with `save.ap: 999999999` or updating `/users/uidA` to jump `save.ap` by `+50000` in one write.
