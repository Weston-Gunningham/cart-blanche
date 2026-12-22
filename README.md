# Cart Blanche

**Play: https://cart-blanche-iz9k.onrender.com**

A minigolf game for phones. You are a tiny golf cart in a giant minigolf park. Drive up to your ball and you switch to hitting it. Hit it, then drive after it.

- Five themed courses of 18 holes, all standing in one park you can drive around: Windmill Meadows, Snack Attack, Shipwreck Shores, Dino Dig, Glow Galaxy.
- Play the computer at four levels: Wobbles, Dents, The Duchess, Cupzilla.
- Play up to three friends online with a four-letter room code. Everyone plays at the same time and the fewest strokes wins.
- Win or find tickets and spend them on paint, hats and balls.

## Run it

Needs Node 20 or newer.

```powershell
npm install
npm start
```

Open http://localhost:8790. A phone on the same Wi-Fi can use this computer's network address with port 8790, if the firewall allows it.

## Check it

```powershell
npm test
```

Runs 31 checks in about five seconds: ball physics, all 90 holes can be finished, no holes overlap, and the online server.

After changing any hole, run `npm run bake` (about 35 seconds) to recalculate pars and positions, then the tests again.

## Hosting

The live copy runs on Render's free plan and updates itself when `main` is pushed. An update ends the server for a few seconds: rooms reconnect by themselves, but put `[skip render]` in the message of a commit that only changes notes. After a quiet spell the first visit wakes the server, which can take up to a minute.

To host it elsewhere: `server.mjs` serves the game and connects players, so any host that runs Node and allows WebSockets works. Build command `npm ci --omit=dev`, start command `npm start`, health check `/health`. It uses the `PORT` the host sets. Rooms live in memory, so run a single copy.

See [START-HERE](START-HERE.md) to continue work.
