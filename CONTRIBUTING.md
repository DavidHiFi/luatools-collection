# Contributing

Thanks for helping with Lua Tools Collection.

## Report a bug

Open an issue with:

- your Steam and Millennium versions
- what you expected and what happened instead
- the plugin log from Steam > Millennium > Logs, if there is one

## Suggest a change

Open an issue first for anything big, so we can agree on it before you build it.

## Send a pull request

1. Fork the repo and make a branch.
2. Install the tools: `pnpm install --frozen-lockfile`.
3. Make your change in `frontend/` or `backend/`.
4. Run `pnpm test` and `pnpm build`. Both must pass.
5. Copy the plugin into Steam's `millennium/plugins` folder and check it in Steam.
6. Keep one change per pull request, and say what you tested.

## License

By sending a pull request you agree your work is shared under this repo's [license](LICENSE).
