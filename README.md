# Poker Ledger

A mobile-friendly poker session tracker built with HTML, CSS and JavaScript. No build step, backend, dependencies or account required for session data.

## Deploy on GitHub Pages

The `poker-ledger` folder is the Git repository root. Push its contents, including `docs/`, to GitHub.

1. Open the repository's **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select your branch (usually `main`), choose **/docs**, and click **Save**.
4. Wait for GitHub's Pages deployment to finish, then open the URL shown there.

All application files live in `docs/`. Assets and module imports use relative URLs, so project URLs such as `https://username.github.io/poker-ledger/` work without configuration. `.nojekyll` allows the files to be served as a plain static app.

GitHub's instructions: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## Data survives refresh

The app automatically saves every session, including players, buy-ins, activity timestamps, stakes, final chip counts, and settlement status, to **localStorage** under `poker-ledger-v2`. It restores the active table and saved sessions when the page loads again. A table saved by an earlier version carries into the history from `poker-ledger-v1`.

Data belongs to the current browser and website origin. It does not sync between devices or transfer from localhost to GitHub Pages. Clearing site data or ending private browsing can remove it. Export a session CSV to keep a separate record. If browser storage is blocked or full, the app shows a warning.

## Run

Run `node serve.mjs`, then open http://127.0.0.1:5173. Run calculation tests with `node --test`.

## Use

1. Set the rupee value per chip and chips per buy-in, then save settings.
2. The default roster starts at zero buy-ins. Click **+ Add buy-in** beside a player to record a buy-in or rebuy. Use **+ Add player** for someone new. Each buy-in is timestamped in the activity log and can be undone there.
3. Select **Final count & settlement** and enter final chips for everyone who bought in, including zero for anyone who busted. Leave unused seats blank. The settlement shows total profit and total loss as you enter the counts.
4. Settle when all issued chips are accounted for. The results immediately count toward **History & standings**.
5. Select **New session** to start another game. Open a saved session from **History & standings** to review it, resume play, or reopen it for corrections.

Settings lock after the first buy-in so the value of existing chips stays consistent. All-time standings add each player's net profit or loss across settled sessions. Player names match regardless of capitalization or surrounding spaces.
