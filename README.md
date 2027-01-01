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
- In **hosted mode**, use an individual staff key for a twelve-hour session. Publish a fictional listing and open the visitor website on another browser. The shared Durable Object persists the catalogue and optimized images. Each revision triggers a WebSocket notification and a fresh filtered read. Saved trips and visitor profiles are device-local. Offline records never merge into this database. File uploads in local-only mode are previews.

## Checks

Run `npm test` after building with Chrome installed. It exercises SQLite photo storage and the local backend in memory. Run `npm --prefix ../gallepulse-web test` for the visitor suite. With the database-free preview running, use `node tests/admin.mjs`, `node tests/council.mjs`, `node tests/officePlus.mjs`, `node tests/officeSync.mjs` and `node tests/visitor.mjs`.

Live-write tests require a maintenance window. The commands `node tests/photos.mjs --live` and `node tests/hosted.mjs --live` use the packaged desktop app, Chrome, Edge and .local/office-key.txt. Set GP_EXE for an installed executable. They temporarily change the lighthouse listing, leave reusable library copies or a handled sample enquiry, and can leave an edit pending if interrupted. Prefer a disposable Worker and fictional records for routine verification.

## Cloudflare

Run `npm run build`, verify both clients and use `npx wrangler@4.173.1 deploy` from this directory with the authorized account. Pushing to GitHub does not deploy. Keep the existing Worker name, DEMOS binding and Durable Object name to retain data. Configure ADMIN_KEY and EDITOR_KEY as separate Wrangler secrets, each a random 64-character lowercase hexadecimal value. OFFICE_KEY remains an administrator fallback when ADMIN_KEY is unset. Configure the replacement administrator key before deploying if the old key was shared. The new session table requires staff to sign in again. Changing a key invalidates its sessions. Never commit credentials or the real database. Use fictional visitor information only.

## Operations for version 1.2

The first staff identity is the primary administrator. The second starts as an editor. Check its assigned role in Staff access before distributing the second key. The service checks identity on every commit. Library deletion requires an administrator and refuses any image used by a saved listing or proposal. The image library is limited to 500 uploads and 100 MiB. Requests per source IP per minute are capped at 12 sign-in attempts, 20 enquiries, 30 alias requests and 120 uploads. The assembly step checks both clients against shared seeds, map anchors, image identifiers and media metadata.

### Backups and recovery

1. Store the matching administrator key in the ignored file `.local/office-key.txt` on a trusted PC. Run `npm run backup` during a quiet period. The command logs out its own session and writes a time-stamped verified SQLite file to `.local/backups`. Discard incomplete .partial files. Protect snapshots as private data. They contain staff records, enquiries, tickets and optimized images. Keep protected off-device copies and review retention after assessment.
2. Run `node tests/recovery.mjs .local/backups/office-<timestamp>.sqlite` with the printed path. This checks the read-only preview and image hashes. For interactive inspection set `$env:GP_RECOVERY` in PowerShell to the same relative path using forward slashes and run `npm run serve:backend`. Clear the variable after closing the preview. The preview serves public gallery photos only.
3. This is a portable catalogue recovery copy. It excludes session tokens and device ownership bindings. Never overwrite a live Durable Object with this file. For full cloud recovery use [Cloudflare SQLite point-in-time recovery](https://developers.cloudflare.com/durable-objects/api/sqlite-storage-api/#pitr-point-in-time-recovery-api) for the same object, during an authorized maintenance window. Preserve a current backup, identify the last known good time, review the affected writes, and verify device ownership, staff access, galleries and revision after recovery. Rotate staff keys following a rollback.

### Isolated rehearsal

Run `node tests/setupRehearsal.mjs` and `npx wrangler@4.173.1 dev --local --port 8796 --persist-to .test/rehearsal --env-file .test/audit/.env` after building. Use the generated test keys only on loopback. With the Worker running, run `node tests/access.mjs` and `node backup.mjs --rehearsal`. The latter prints a test snapshot path for the recovery check. For the sample contrast audit start a clean local SQLite preview on 5180 and run `node tests/contrast.mjs`.

See [assessment rehearsal](ASSESSMENT.md) for the participant prompts and evidence checklist.
