# GallePulse shared backend and deployment

[Visitor website](https://gallepulse-suite.appex-property-developers.workers.dev/web) · [Council office](https://gallepulse-suite.appex-property-developers.workers.dev/admin) · [Integration review](INTEGRATION_REVIEW.md)

This repository owns the shared catalogue rules, seed records, local SQLite server, Cloudflare Worker, photo storage, deployment and cross-client tests. Application source is maintained separately.

| Repository | Contents |
| --- | --- |
| [gallepulse-web](https://github.com/GUI-PROJECT/gallepulse-web) | Visitor website, local media and web tests |
| [gallepulse-admin](https://github.com/GUI-PROJECT/gallepulse-admin) | Council React UI, Windows Electron packaging and desktop tests |
| [gallepulse-suite](https://github.com/GUI-PROJECT/gallepulse-suite) | This integration project |

Both client repositories require organization access. Earlier combined commits and Windows downloads remain in this repository's history. The last combined source commit is d9e7149.

## Build and run

Use Node 24 and npm. Clone all three repositories as siblings. Keep the client folder names exactly as above. The backend folder may also be called GallePulse. From the backend folder run the following commands.

```sh
npm ci
npm --prefix ../gallepulse-web ci
npm --prefix ../gallepulse-admin ci
npm run build
```

The build compiles the clients separately. The admin bundler adds the built visitor assets to a generated directory for the offline desktop preview. The suite assembles the two entry points and hashed bundles in .cloud. Generated files are ignored by Git.

- For the **database-free rehearsal**, run `npm run dev`. Open [office](http://127.0.0.1:5176/admin) and [visitor](http://127.0.0.1:5176/web) in separate tabs of one browser profile. The admin dev server and built web portal share browser storage. Rebuild after visitor code changes. Ports 4198 and 5176 must be free.
- For **local SQLite**, run `npm run serve:backend` after building. Open [office](http://127.0.0.1:5180/admin) and [visitor](http://127.0.0.1:5180/web). Separate browser profiles on the same PC share the local catalogue through server-sent events. Records live in .local/council.sqlite. Reset affects all local clients. This mode uses simulated identities and must stay on loopback.
- In **hosted mode**, use a private office key to unlock a staff session. Publish a fictional listing and open the visitor website on another browser. The shared Durable Object persists the catalogue and optimized images. Each revision triggers a WebSocket notification and a fresh filtered read. Saved trips and visitor profiles are device-local. Offline records never merge into this database. File uploads in local-only mode are previews.

## Checks

Run `npm test` after building with Chrome installed. It exercises SQLite photo storage and the local backend in memory. Run `npm --prefix ../gallepulse-web test` for the visitor suite. With the database-free preview running, use `node tests/admin.mjs`, `node tests/council.mjs`, `node tests/officePlus.mjs`, `node tests/officeSync.mjs` and `node tests/visitor.mjs`.

Live-write tests require a maintenance window. The commands `node tests/photos.mjs --live` and `node tests/hosted.mjs --live` use the packaged desktop app, Chrome, Edge and .local/office-key.txt. Set GP_EXE for an installed executable. They temporarily change the lighthouse listing, leave reusable library copies or a handled sample enquiry, and can leave an edit pending if interrupted. Prefer a disposable Worker and fictional records for routine verification.

## Cloudflare

Run `npm run build`, verify both clients and use `npx wrangler@4.173.1 deploy` from this directory with the authorized account. Pushing to GitHub does not deploy. Keep the existing Worker name, DEMOS binding and Durable Object name to retain data. Provision OFFICE_KEY through Wrangler secrets on a fresh deployment using a random 64-character lowercase hex string. Never commit credentials or the real database. Roles after office unlock remain simulated. Use fictional visitor information only.
