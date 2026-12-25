# Architecture

| Path                | What it is                                                    |
| ------------------- | ------------------------------------------------------------- |
| `apps/api`          | NestJS server: rooms, timers, rate limits, server-sent events |
| `apps/web`          | React for screens and controls, PixiJS for the cards          |
| `packages/engine`   | Pure rules engine, shared by the server and web app           |
| `packages/protocol` | Zod schemas and types for messages between them               |

The server is authoritative. Clients send actions, the server applies them with the rules engine, and each player gets back events with other players' hidden cards removed. The web app animates from those events.

## Rules

- 2–8 players get 3 cards each. A hand is worth its best single-suit total: aces are 11, face cards are 10. Three of a kind is 30.5.
- On your turn, draw from the deck or take the top discard, then discard one. You can't put back a discard you just took.
- Or knock instead of drawing. Everyone else gets one more turn, then hands are revealed.
- The lowest hand loses 1 chip, or 2 if they knocked. Everyone tied for lowest loses.
- 31 ends the round immediately and everyone else loses 1 chip, including a knocker.
- You're out at 0 chips, and the last player with chips wins. If everyone left goes out at once, they share the win.

## Good to know

- Games are kept in memory, so restarting the API ends them.
- The API uses server-sent events because the tunnel it runs behind broke WebSockets.
- Seat tokens in `localStorage` are a player's only identity. There are no accounts.
- Animations for game events must go on the `timeline` passed to `animate()`, or the next move won't wait for them.
