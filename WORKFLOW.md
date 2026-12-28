# CardMaker | Admission and card workflow

## Current library setup

```mermaid
flowchart TD
  A[Reception QR /join] --> B[Balaji Library admission form]
  C[Direct /register link] --> B
  B --> D[React membership service]
  D --> E[Apps Script register]
  E --> F[(Google Sheets · Sheet1)]
  F --> G[Pending application with member ID]
  G --> H{Library admin review}
  H -->|Reject| I[Rejected status]
  H -->|Review| T[Select template and preview card]
  T -->|Approve| J[Member screen unlocks PDF]
  J --> K[View validity · PDF · Print]
  G --> L[Member checks status]
  L --> E2[Apps Script status or member lookup]
  E2 --> F
```

The repository contains a React client and an Apps Script web app. The deployed script and its access settings have not been independently verified. No live member data was used for this review.

- **Registration** uses the same form for QR and direct links. A member submits name, father's name, phone, seat, plan, fee, payment date and joining date. The fee is entered manually. It is not a payment gateway confirmation.
- **Storage** uses 15 spreadsheet columns. The other seven fields are member ID, valid-through date, application status, card status, card URL, creation time and approval time. The client also caches member information and remembers tracked IDs in the browser.
- **API** reads connection health, individual members, searches and the member list. Writes include registration, approval, rejection, deletion and card URL updates. See [Apps Script](google-apps-script/Code.gs) and [client](src/services/membershipService.js).
- **Cards** use a shared [membership card](src/components/MembershipCard.jsx) with a logo, member ID, name, plan and validity dates. The QR is on the admission poster only. The browser generates the PDF after approval.
- **Card studio** is at /admin/designer. A saved template is the default for approvals in that browser. When the admin confirms a custom design, the client calls the existing updatecardurl action before approve. A versioned URL fragment carries the branding, including a small logo if uploaded. Earlier records use the Balaji Library default. The two requests are separate, so a failed approval may leave the design saved on a pending record. This does not create separate organisation accounts or change the admission database.

## Proposed business onboarding

```mermaid
flowchart TD
  A[Owner account] --> B[Create organisation and invite staff]
  B --> C[Set plans and admission fields]
  C --> D[Design and publish a versioned card template]
  D --> E[Business QR and unique admission URL]
  E --> F[Application for this organisation]
  F --> G{Authorised staff review}
  G -->|Reject| H[Private decision and reapply option]
  G -->|Approve| I[Membership with start and expiry dates]
  I --> J[Issue card using published template]
  J --> K[Private member view and PDF]
  J --> L[QR verification with minimal status]
  I --> M[Renew, expire or revoke]
  M --> L
```

| Business | Suggested admission fields | Card information |
| --- | --- | --- |
| Gym | Plan, start date, training slot | Plan and validity |
| Library | Seat, shift, plan | Seat, shift and expiry |
| Coaching | Course, batch, roll number | Course and batch |
| Academy | Programme, group, season | Programme and season |
| Club | Membership tier, renewal date | Tier and validity |

## Recommended build order

1. **Protect the current service before expansion.** The [login check](src/services/authService.js) runs in the browser and includes fallback credentials. The checked-in script does not enforce admin identity on list or moderation requests. Review deployment access, replace client-side credentials, rotate exposed credentials, enforce permissions on every privileged operation and restrict member lookups. Avoid storing sensitive profiles on shared devices. See [OWASP guidance](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html).
2. **Create isolated workspaces.** Use Supabase Auth and PostgreSQL with organisations, staff roles, members, plans, applications, memberships, templates and audit events. Scope each business record and private logo to an organisation. Enforce [row-level policies](https://supabase.com/docs/guides/database/postgres/row-level-security) and server-side checks. Test that two businesses cannot read, edit or export one another's records.
3. **Build owner setup.** Give each business a unique join link and QR. Show the business name before admission. Let owners select fields and publish a template. Keep previous versions for issued cards. Never send a generic marketing enquiry into the library registration form.
4. **Pilot before migration.** Back up the library sheet, test an import in staging and compare counts, duplicate IDs, dates, fees and statuses. Preserve legacy links through a mapping. Agree a cutover and rollback plan before changing production. Keep Sheets optional for export.
5. **Expand after validation.** Add renewal history, reminders, payment reconciliation and attendance as separate features. Keep personal data out of public QR codes. Test expired and revoked cards, staff permissions, mobile form errors and PDF readability before onboarding more organisations.

