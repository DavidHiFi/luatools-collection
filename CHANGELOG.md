# Changelog

## Unreleased

- Fix: "Show disabled games" now reaches the backend. The frontend sends
  `{ showDisabled = <bool> }`, but the Lua function treated the table as a
  truthy boolean, so disabled games were always included.
- Fix: a failed `fs.list` no longer errors the backend call; it logs the
  reason and returns an empty list.
- Fix: only `.lua` and `.lua.disabled` files are read, so a file such as
  `789.luax` no longer adds app 789 to the collection.

## 0.0.2

- Guard saved settings against corrupt values; add a real Refresh button and a
  last-check status line.
- Refresh the collection automatically every 15 seconds.
