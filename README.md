# MobSquad Move

One live view of every engineer's move to Canada: for the client whose engineer's US visa is running out, and for the engineer making the move.

Concept by Abdullahi Afolabi. Sample data. Not affiliated with MobSquad.

## What it does

MobSquad gets engineers a Canadian work permit in about six to eight weeks and permanent residence in about two years. Today neither the client nor the engineer can see where a move stands. Move adds that view.

- **Moves board (client).** Every engineer in progress: role and office, current US visa and when it ends, current step, and a coverage verdict that compares the US visa end date with the end of the permit window:
  - **Covered**: two weeks or more to spare.
  - **Tight**: under two weeks to spare.
  - **Gap**: the permit could arrive after the US visa ends, with the number of days at risk.

  Filter by verdict and office, sort by expiry, export to CSV. A move opens in a drawer on wide screens and as its own page on phones, with the ten-step timeline, **Mark step done** and dated notes.

- **Gap planner (client).** Enter the US visa end date, the date the permit can be filed and the office. The server returns the permit window, the latest safe filing date (expiry minus eight weeks), the margin, the verdict and a one-sentence recommendation. **Add to moves** puts the engineer on the board.
- **My move (engineer).** What's next, in one card; the checklist of steps; documents with their status, and sending a needed one; countdowns to landing and to the first day at the office.
- **Viewing as.** Switches between the sample client (Harbourline Payments) and the sample engineer (Priya Raman). Everyone in the demo is fictional. All dates are relative to today, so the sample always looks current.

## Architecture

```
src/
  domain/      Pure TypeScript: dates, planner (permit window, verdict, recommendation),
               moves (step projection, coverage, mark done, notes, documents), sample seed
  server/      MoveRepository interface; in-memory and MongoDB implementations;
               instance.ts picks one; preload.ts runs client queries during server rendering
  graphql/     Schema, resolvers, Apollo Server factory, client operations
  app/         Next.js App Router pages and route handlers
    api/graphql      Apollo Server (@as-integrations/next)
    api/health       GET, REST: { status, store, time }
    api/moves.csv    GET, REST: the board as CSV
  components/  Board, move detail and drawer, planner, engineer view,
               <ms-countdown> web component and its React wrapper
  lib/         Apollo Client and cache policy, formatting, CSV
e2e/           Playwright: flows, axe accessibility, responsive 320 to 1280 px
```

- **Next.js (App Router), React 19, TypeScript strict.**
- **GraphQL.** Apollo Server 5 in a route handler; Apollo Client 4 in the browser. Pages are rendered on the server with the same queries the browser uses, and that data seeds the Apollo cache, so the first paint needs no request. One client lives for the whole visit; only the pages that read data load it, so the welcome page is static and ships no Apollo code.
- **Cache, not refetch.** Mutations (`markStepDone`, `addNote`, `addMove`, `submitDocument`) return the changed move and Apollo writes it into the normalized cache. Nothing is refetched, so on a serverless host a fresh instance can't undo what the visitor just did. A move already in the cache opens with no request at all.
- **Data.** `MoveRepository` has two implementations:
  - in-memory, seeded with the sample data, used by default;
  - MongoDB, using the official driver, selected when `MONGODB_URI` is set. Optional `MONGODB_DB` defaults to `mobsquad_move`. An empty database is seeded on first use. Writes carry a revision so two writers can't overwrite each other.

  The same contract tests run against both; the MongoDB ones use `mongodb-memory-server`.

- **Web component.** `<ms-countdown date="YYYY-MM-DD" label="...">` is a custom element with shadow DOM and no framework. It refreshes every 30 seconds, stops its timer when removed and takes its colours from CSS custom properties, so a WordPress page could use it as well.

## Run it

Needs Node 20 or later (developed on 24).

```bash
npm install
npm run dev          # http://localhost:4690
npm run build && npm start
```

To use MongoDB instead of memory:

```bash
MONGODB_URI="mongodb://localhost:27017" npm run dev
```

## Test it

```bash
npm run lint
npm run typecheck
npm test                                   # Vitest: domain, resolvers, repositories, components
npm run build && PW_CHANNEL=chrome npm run test:e2e   # Playwright on port 4691, desktop and Pixel 7
```

`PW_CHANNEL=chrome` uses the installed Chrome instead of a downloaded Playwright browser. The end-to-end suite starts its own production server, so every run starts from fresh sample data.

## Deploy

Vercel, with this folder as the root directory. `vercel.json` sends `X-Robots-Tag: noindex` and the pages carry a robots noindex meta tag. Without `MONGODB_URI` each server instance keeps its own in-memory sample data.
