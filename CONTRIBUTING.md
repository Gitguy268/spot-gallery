# Contributing

Bug reports and pull requests are welcome. For a large change, open an issue first so we can talk it through.

1. Fork the repository and create a branch.
2. Open `index.html` in a browser, or double-click `start.command`. There is no build step: the CSS and JavaScript live inside `index.html`, and `data.js` lists the media.
3. Run `npm ci`, `npx playwright install chromium webkit`, `npm test` and `npm run metadata` before you open the pull request.
4. Keep the pull request small and focused, and describe what you changed and why.

New media goes through `scripts/prepare-media.mjs` (`npm run media`). It downloads the source from one of the Spot repositories, strips all metadata, pixelates collar tags, writes the licence into the file and updates `data.js`. A picture must not show a person, a readable name tag, an address, a phone number or a QR code, and merchandise stays out.

By contributing you agree that code you add is released under the MIT licence and media you add under CC BY-SA 4.0, as described in [NOTICE](NOTICE). Never commit secrets, API keys or `.env` files.
