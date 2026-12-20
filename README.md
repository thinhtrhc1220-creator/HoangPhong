# Messenger Bot

This project can run in Replit or on Windows with CMD. Use Node.js 24.x in both places.

## Run in Replit

Use the **Project** run button. It starts the single `Start bot` workflow. Do not start `npm start` in a second Shell at the same time.

## Run on Windows CMD

1. Extract `generated-artifacts/bot-windows.zip`.
2. Install Node.js 24.x (the installer includes npm).
3. Copy your private `config.json` and `appstate.json` into the extracted folder. The package intentionally excludes these files.
   - If you do not have a `config.json`, `run.bat` creates one from `config.example.json`; edit it and add your bot admin IDs.
   - Copy `appstate.json` from a secure backup. Never send it in chat or commit it to Git.
4. Double-click `run.bat`, or open CMD in the folder and run:

   ```bat
   npm ci
   npm start
   ```

The first install may take a few minutes because SQLite and other native packages need platform-specific binaries. If npm reports a missing C++ build tool, install the Visual Studio Build Tools and retry.

## Create the download package

Run `npm run bundle` in the Replit Shell. The safe source package is created at:

```text
generated-artifacts/bot-windows.zip
```

Download that file from the Replit Files panel. The package excludes `config.json`, `appstate.json`, `FastConfigFca.json`, local SQLite databases, `node_modules`, and generated output. Copy private configuration/session files separately only when you are ready to run it on your own computer.

To preserve current bot data on Windows, stop the Replit bot first, then transfer the needed database files securely as a separate step. Do not run both copies at once with the same Facebook session.

## Checks

- `npm run check:runtime` validates Node.js, configuration, session-file presence, and bundled Facebook-client packages without logging in.
- `npm start` runs the same preflight automatically before starting the bot.
- The web status page uses `PORT` when set, otherwise port `2006`.

## Optional image commands

The `bolac` and `caro` commands use the pure-JavaScript `jimp` package and do not need native Canvas. Other image commands in the project may still require Canvas and can remain unavailable on systems without its native dependencies.
