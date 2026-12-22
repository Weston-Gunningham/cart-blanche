# Status | 2026-12-22

First playable version, live at https://cart-blanche-iz9k.onrender.com (Render free plan, Virginia). Code: https://github.com/Weston-Gunningham/cart-blanche. An older private copy in the owner's Claude account is no longer needed.

## Checked

| What | Result |
|---|---|
| `npm test` | 31 of 31 pass |
| All 90 holes | Each finishes within two over par in at least one of three simulated tries |
| Full 18-hole matches through the real game | Finished on every course. Typical computer totals: Wobbles 85, Dents 45 to 49, The Duchess 43, Cupzilla 37 |
| Random driving, three minutes per course | No traps and no escaping the park |
| Two players through the server | Join by link, refuse and accept an invite, matching scorecards, reconnect after a drop, friend leaving, 90-second limit |
| Two players through a copy of Claude's restrictions with a stand-in live room | Loads with nothing blocked, matching scorecards after three holes |
| Two players on the live site | Joined by invite link, matching scorecards after three holes. Messages took about 32 ms from one player to the other, both on this computer |
| Four players on the live server | All hear each other, a fifth is refused. Messages only, not a played round |
| Updating the live site | No failed page requests in 155 during a changeover |
| Continue a saved round | Hole and both scores restored |
| Screens | Phone upright, phone sideways, desktop. No text cut off in the garage or scorecard |
| Speed | About 14 ms a frame on integrated Intel graphics |

## Not checked

See [KNOWN-ISSUES](KNOWN-ISSUES.md). The main ones are a real phone, sound by ear, and two players on different networks.
