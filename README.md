# GATE PYQ Practice

A local React, Vite, TypeScript, and Tailwind practice app using the question bank and calculator already in the workspace.

## Run locally

From this directory:

```powershell
npm install
npm run dev
```

Open the local URL printed by Vite (by default, `http://127.0.0.1:5173/`).

The `predev` and `prebuild` scripts copy `MILB_PYQ_Database/local_questions.json`, its image assets, and the calculator files from the parent workspace into Vite's `public` directory. The original database and calculator files are not modified. Re-run the app or build after updating the source data.

## Deploy to Cloudflare Pages

The app is a static site; no server or database service is required. The packaged files in `public` let Cloudflare build the app even when the parent workspace folders are not part of the repository.

1. Push this app folder to a GitHub or GitLab repository. Include `public/data` and `public/calculator`; they contain the question bank, images, and calculator needed by the site.
2. In Cloudflare, create a Pages project and connect that repository.
3. Set the project root directory to the app folder (leave it blank if the repository itself is this folder).
4. Set the build command to `npm run build` and the build output directory to `dist`.
5. Set the `NODE_VERSION` environment variable to `22` for production builds.

Cloudflare will build and publish the site on each push. For a one-time deployment without Git integration, run `npm run build` locally and upload the generated `dist` folder as a Pages Direct Upload.

## Validation

```powershell
npm run test
npm run lint
npm run build
```

Progress is stored in this browser's local storage. The database does not include an authoritative answer key, so the app summarizes response status without calculating a score.
