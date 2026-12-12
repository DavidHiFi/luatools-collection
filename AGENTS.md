# Lua Tools Collection: project instructions

A Millennium plugin for Steam that keeps one library collection filled with every
game that has a Lua Tools script in `config/stplug-in`.

- Frontend: `frontend/index.tsx` (React/Preact over `@steambrew/client`). Backend: `backend/main.lua`.
- Build: `pnpm install --frozen-lockfile` then `pnpm build`. The build output is
  `.millennium/Dist/index.js`, which is committed: rebuild it whenever the frontend changes.
- Test: `node tests/verify-dynamic.cjs` (runs the built `Dist/index.js` against mocks).
- Run: install Millennium, then put the plugin in Steam's `millennium/plugins` folder.

Never break: a corrupt saved setting must not stop the plugin starting; a failed
backend call must keep the collection's earlier games; the poll runs every 15
seconds and only rewrites the collection when something changed.
