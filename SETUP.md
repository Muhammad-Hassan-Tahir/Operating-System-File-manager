# Run OS File Manager in VS Code

This is the browser version of the OS File Manager project: an educational
workspace that simulates file and folder operations. It does not touch the
files on your computer.

## What you need

- [Node.js 20 or newer](https://nodejs.org) (check with `node -v`)
- [VS Code](https://code.visualstudio.com)
- Optional: [Bun](https://bun.sh) if you prefer it over npm

## Setup

1. Unzip this folder somewhere, for example `C:\os-file-manager` or `~/os-file-manager`.
2. In VS Code: **File → Open Folder…** and pick that folder.
3. Open the terminal inside VS Code: **Terminal → New Terminal**.
4. Install the dependencies (one time only):

   ```sh
   npm install
   ```

   Or, if you use Bun:

   ```sh
   bun install
   ```

5. Start the app:

   ```sh
   npm run dev
   ```

6. Hold **Ctrl** (or **Cmd** on Mac) and click the address the terminal prints,
   usually `http://localhost:5173`. The app opens in your browser.

To stop it, press **Ctrl + C** in the terminal.

## Other commands

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the app for editing, with live reload |
| `npm run build` | Builds the production version |
| `npm run preview` | Serves the built version so you can check it |
| `npm test` | Runs the project's tests |
| `npm run lint` | Checks code style |

## Notes

- `src/routeTree.gen.ts` is generated automatically — don't edit it by hand.
- Routes live in `src/routes`; the file-based router picks them up on its own.
- The workspace is held in memory for the current session, so a page refresh
  resets it to the sample files.

## Troubleshooting

- **`npm install` fails or is very slow** — make sure Node is 20 or newer
  (`node -v`), then delete `node_modules` and try again.
- **Port already in use** — close the other app using it, or stop the other
  terminal running `npm run dev`.
- **Blank page after editing** — check the terminal for an error message, then
  save the file again; the dev server reloads on its own.
