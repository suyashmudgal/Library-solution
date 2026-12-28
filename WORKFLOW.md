# CardMaker owner workflow

## Local app

Use Node 24 with node:sqlite. Run `npm run build` followed by `npm start`. The default address is http://127.0.0.1:5174/admin/login. Development uses `npm run dev`. Run `npm test` for an isolated in-memory API test.

The server stores data in `.cardmaker-private/owners.sqlite` under the project working directory. Keep this directory private and persistent. Back up the database before migrations. The original Apps Script and Sheets data have not been migrated. Previously printed generic QR codes need replacing with organisation-specific posters.

## Accounts

Sign in with the platform account. For a completely new database, run `node server/bootstrap.mjs` once to create the first platform account. Existing installations do not need another account. Keep the printed password private.

1. Create a username under Owner accounts. Copy the generated password before pressing Done. Share it privately with that owner.
2. The owner signs in, enters the organisation name, chooses a card title, colour, pattern and optional logo, and finalises the design. Seat and guardian fields are optional per organisation.
3. The owner can now open Applications, Card studio and Admission QR. On subsequent logins, setup is skipped.
4. Pausing an account ends its sessions and disables new admissions. Restoring access lets the owner sign in again. Reset password invalidates existing sessions. Already issued member links remain accessible to anyone holding their private code.

## Admissions

```mermaid
flowchart TD
  A[Platform creates owner login] --> B[Owner names organisation]
  B --> C[Finalise card and admission fields]
  C --> D[Owner dashboard]
  D --> E[Print organisation QR]
  E --> F[Member submits application]
  F --> G[Private status link]
  F --> H[Organisation review queue]
  H -->|Approve| I[Snapshot current design]
  H -->|Reject| J[Declined status]
  I --> K[Download PDF on status screen]
  G --> K
  G --> J
```

The member should keep the private code or original link. Anyone with it can access that individual status and approved card. Member IDs alone do not enable anonymous lookups. Payment is manually reviewed. Changing a design affects future approvals.
