# Requirements Document

## Introduction

CardMaker is currently a single-tenant React + Vite + Tailwind v4 app that issues digital membership cards for "Balaji Library." All data persistence runs through Google Apps Script talking to a Google Sheet, authentication is a single hardcoded username/password pair stored in environment variables, and every piece of branding (org name, phone numbers, Hindi address) is embedded in JSX source code.

This feature transforms CardMaker into a production-ready, mobile-first Multi-Tenant SaaS Platform. Any business — a library, gym, coaching centre, or sports academy — can sign up, configure their brand, define their own membership plans, and start issuing digital membership cards to their members, all powered entirely by Supabase (Postgres + Auth + Storage + Realtime). The existing "Balaji Library" deployment is preserved as a first-tenant instance and its old QR-code URLs remain functional via backward-compatible redirects.

The migration is structured in five phases:
1. Remove Google Sheets / Apps Script dependency; wire in Supabase client.
2. Create the Supabase database schema and Row-Level Security policies.
3. Replace hardcoded auth with Supabase Email+Password auth and add a business onboarding wizard.
4. Implement multi-tenant routing and dynamic, org-driven components.
5. Upgrade the admin dashboard to a full mobile-first operations centre.

---

## Glossary

- **Platform**: The CardMaker SaaS application being built.
- **Owner**: A business owner who registers on the Platform, creates an Organization, and manages that Organization's members.
- **Organization** (Org): A single business tenant record in the `organizations` table, identified by a unique URL slug. Owned by one Owner.
- **Member**: An individual who submits a membership application to an Organization.
- **Member Code**: A sequential, human-readable identifier scoped to an Organization (e.g. `MEM00001`, `MEM00002`).
- **Supabase_Client**: The `@supabase/supabase-js` browser client initialised from `src/lib/supabaseClient.js`.
- **Supabase_Auth**: Supabase's built-in email+password authentication service.
- **RLS**: Supabase Row-Level Security policies that enforce data isolation between tenants.
- **Onboarding_Wizard**: The 2-step UI flow at `/onboarding` where a new Owner configures their Organization.
- **Card_Theme**: A JSONB object (`headerColor`, `footerColor`, `accentColor`, `showPhoto`) stored per Organization that controls the visual appearance of membership cards.
- **Custom_Fields**: Business-type-specific fields stored as JSONB (`custom_data`) on member records (e.g. `seatNumber` and `shift` for libraries; `batchName` and `course` for coaching centres; `fitnessGoal` and `bloodGroup` for gyms).
- **Membership_Plan**: A record in `membership_plans` defining a plan name, duration in months, and price, scoped to one Organization.
- **QR_Standee**: A printable A4 poster containing a QR code that points to the Organization's public registration URL (`/r/:orgSlug`).
- **Digital_Card**: The rendered, shareable membership card page at `/card/:orgSlug/:memberCode`.
- **Dashboard**: The protected multi-tenant admin UI at `/admin` where the Owner manages their Organization's members.
- **Anon**: An unauthenticated browser session (Supabase anon key).
- **GAS**: Google Apps Script — the legacy backend being removed.
- **SaaS_Landing**: The new public homepage at `/` that markets the Platform and directs visitors to sign up or log in.

---

## Requirements

### Requirement 1: Remove Google Sheets and Google Apps Script Dependency

**User Story:** As a developer, I want all runtime calls to Google Apps Script and Google Sheets removed, so that the Platform no longer depends on a third-party script execution environment.

#### Acceptance Criteria

1. THE Platform SHALL include `@supabase/supabase-js` as a production dependency in `package.json`.
2. THE Platform SHALL expose a `src/lib/supabaseClient.js` module that initialises and exports a single Supabase_Client instance using `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` environment variables.
3. THE Platform SHALL remove all source-code imports of `membershipService.js` functions that call Google Apps Script URLs (`callGasPost`, `callGasGet`, `getGoogleAppsScriptUrl`, `setGoogleAppsScriptUrl`, `testGoogleAppsScriptConnection`).
4. THE Platform SHALL remove the `google-apps-script/Code.gs` file and all references to it.
5. THE Platform SHALL update `.env.example` to contain exactly three variables: `VITE_APP_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY`, with no references to `VITE_GOOGLE_APPS_SCRIPT_URL`, `VITE_GOOGLE_SHEET_URL`, `VITE_ADMIN_USERNAME`, or `VITE_ADMIN_PASSWORD`.
6. WHEN `npm run build` is executed after the migration, THE Platform SHALL produce zero compilation errors.

---

### Requirement 2: Supabase Database Schema

**User Story:** As a developer, I want a single, ready-to-run SQL file that creates all tables, indexes, and RLS policies, so that any Supabase project can be initialised by pasting `supabase/schema.sql` into the SQL Editor.

#### Acceptance Criteria

1. THE Platform SHALL provide a `supabase/schema.sql` file containing all `CREATE TABLE`, `CREATE INDEX`, `ALTER TABLE ENABLE ROW LEVEL SECURITY`, and `CREATE POLICY` statements required for the Platform.
2. THE `organizations` table SHALL contain columns: `id` (UUID primary key with `gen_random_uuid()` default), `owner_id` (UUID referencing `auth.users`), `name` (text, not null), `slug` (text unique not null), `business_type` (text, constrained to `'library'`, `'gym'`, `'coaching'`, `'academy'`, `'other'`), `tagline` (text), `phone` (text), `address` (text), `logo_url` (text), `card_theme` (jsonb), `created_at` (timestamptz defaulting to `now()`).
3. THE `membership_plans` table SHALL contain columns: `id` (UUID PK), `organization_id` (UUID FK to `organizations` with `ON DELETE CASCADE`), `plan_name` (text not null), `duration_months` (integer not null), `price` (numeric not null), `is_active` (boolean default `true`), `created_at` (timestamptz).
4. THE `members` table SHALL contain columns: `id` (UUID PK), `organization_id` (UUID FK to `organizations` with `ON DELETE CASCADE`), `member_code` (text not null), `full_name` (text not null), `guardian_name` (text), `mobile` (text not null), `email` (text), `photo_url` (text), `plan_id` (UUID FK to `membership_plans` nullable), `plan_name` (text), `fee_amount` (numeric), `payment_status` (text constrained to `'PAID'`, `'PENDING'`, `'PARTIAL'`), `payment_date` (date), `joining_date` (date), `valid_till` (date), `status` (text constrained to `'PENDING'`, `'APPROVED'`, `'REJECTED'`), `custom_data` (jsonb), `created_at` (timestamptz), `approved_at` (timestamptz).
5. THE `supabase/schema.sql` file SHALL create a unique index on `organizations.slug`.
6. THE `supabase/schema.sql` file SHALL create a composite unique index on `(organization_id, member_code)` in the `members` table.
7. THE `supabase/schema.sql` file SHALL enable Row-Level Security on all three tables.
8. THE `supabase/schema.sql` file SHALL include a Supabase Storage bucket definition for `org-assets` configured for public read access.

---

### Requirement 3: Row-Level Security Policies

**User Story:** As a business owner, I want my tenant's data to be inaccessible to other tenants, so that member records, plans, and org settings are never leaked across Organizations.

#### Acceptance Criteria

1. THE RLS policy on `organizations` SHALL allow an Anon session to `SELECT` exactly one row WHERE `slug` matches the queried value, and no other rows.
2. THE RLS policy on `membership_plans` SHALL allow an Anon session to `SELECT` rows WHERE `organization_id` matches a known org id AND `is_active = true`.
3. THE RLS policy on `members` SHALL allow an Anon session to `INSERT` a new member row WHERE the inserted `status` value equals `'PENDING'`; any other status value on insert SHALL be rejected by the policy.
4. THE RLS policy on `members` SHALL allow an Anon session to `SELECT` a member row WHERE `member_code` matches the queried value AND `organization_id` matches the org, OR WHERE `mobile` matches and `organization_id` matches.
5. THE RLS policy on `organizations` SHALL allow an authenticated Owner to `SELECT`, `INSERT`, `UPDATE`, and `DELETE` rows WHERE `owner_id = auth.uid()`.
6. THE RLS policy on `membership_plans` SHALL allow an authenticated Owner to full CRUD WHERE the parent `organization_id` belongs to the Owner (`auth.uid() = organizations.owner_id`).
7. THE RLS policy on `members` SHALL allow an authenticated Owner to full CRUD on members WHERE `organization_id` belongs to the Owner.
8. WHEN an authenticated session's `auth.uid()` does not match a row's `owner_id` chain, THE RLS policy SHALL deny all write operations on that row, ensuring zero cross-tenant data mutation.

---

### Requirement 4: Supabase Authentication

**User Story:** As a business owner, I want to register with an email and password and have my session persist across page refreshes, so that I do not need to log in every time I open the Dashboard.

#### Acceptance Criteria

1. THE Platform SHALL replace the `authService.js` localStorage/sessionStorage token mechanism with Supabase_Auth email+password sign-up and sign-in.
2. WHEN an Owner submits valid credentials on the `/signup` page, THE Supabase_Client SHALL call `auth.signUp()` and redirect the Owner to `/onboarding` on success.
3. WHEN an Owner submits valid credentials on the `/login` page, THE Supabase_Client SHALL call `auth.signInWithPassword()` and redirect the Owner to `/admin` on success.
4. WHEN an Owner submits invalid credentials on the `/login` page, THE Platform SHALL display the error message returned by Supabase_Auth without exposing raw stack traces.
5. WHEN an Owner clicks the logout button in the Dashboard, THE Supabase_Client SHALL call `auth.signOut()` and redirect the Owner to `/login`.
6. WHILE a Supabase_Auth session is active, THE Platform SHALL automatically refresh the JWT before expiry using the Supabase_Client's built-in session management.
7. THE Platform SHALL remove all references to `VITE_ADMIN_USERNAME` and `VITE_ADMIN_PASSWORD` from authentication logic.
8. WHEN an unauthenticated user navigates to any `/admin` route, THE Platform SHALL redirect the user to `/login`.

---

### Requirement 5: Business Onboarding Wizard

**User Story:** As a new business owner, I want a guided setup wizard that collects my business details and configures my membership plans and card branding in one flow, so that I can go from sign-up to issuing cards without reading any documentation.

#### Acceptance Criteria

1. THE Onboarding_Wizard SHALL be accessible only to authenticated Owners who do not yet have an Organization record; unauthenticated users SHALL be redirected to `/login`.
2. THE Onboarding_Wizard Step 1 SHALL collect: Business Name (required), URL Slug (auto-generated from Business Name, editable, validated for URL-safe characters and uniqueness against existing slugs), Business Type (select: library / gym / coaching / academy / other), Phone, and Address.
3. WHEN an Owner edits the Business Name field in Step 1, THE Onboarding_Wizard SHALL automatically derive a URL slug by converting the name to lowercase, replacing spaces with hyphens, and removing non-alphanumeric characters.
4. WHEN an Owner submits a slug that already exists in the `organizations` table, THE Onboarding_Wizard SHALL display an inline error and prevent progression to Step 2.
5. THE Onboarding_Wizard Step 2 SHALL collect: card header colour (hex, with preset swatches), card footer colour (hex, with preset swatches), card accent colour (hex), a toggle for showing the member photo on the card, and an initial set of Membership_Plans (name, duration in months, price).
6. WHEN an Owner selects a Business Type in Step 1, THE Onboarding_Wizard Step 2 SHALL pre-populate Membership_Plan suggestions appropriate for that type (e.g. 1 Month / 3 Months / 6 Months / 12 Months for libraries; daily / monthly / quarterly for gyms).
7. WHEN an Owner selects Business Type `'library'`, THE Onboarding_Wizard SHALL enable the Custom_Fields toggle for `seatNumber` and `shift` by default.
8. WHEN an Owner selects Business Type `'coaching'`, THE Onboarding_Wizard SHALL enable the Custom_Fields toggle for `batchName` and `course` by default.
9. WHEN an Owner selects Business Type `'gym'`, THE Onboarding_Wizard SHALL enable the Custom_Fields toggle for `fitnessGoal` and `bloodGroup` by default.
10. WHEN an Owner completes and submits Step 2, THE Platform SHALL write one row to `organizations` and one or more rows to `membership_plans` inside a single Supabase transaction (or sequential inserts with rollback on failure), then redirect the Owner to `/admin`.
11. THE Platform SHALL include a preset labelled "Balaji Library" in Step 2 that pre-fills the card theme colours matching the original orange header (`#ea580c`) and green footer (`#047857`).

---

### Requirement 6: Multi-Tenant Routing

**User Story:** As a user of the Platform (whether a business owner, a member applying for a card, or a visitor checking status), I want URLs to be predictable and scoped to a specific Organization, so that bookmarks and QR codes remain stable.

#### Acceptance Criteria

1. THE Platform SHALL serve a SaaS_Landing page at `/` that describes the Platform's value proposition and provides "Start Free" (→ `/signup`) and "Owner Login" (→ `/login`) calls to action.
2. THE Platform SHALL serve a public member registration page at `/r/:orgSlug` that loads the named Organization's branding, active plans, and enabled Custom_Fields from Supabase.
3. WHEN a user navigates to `/register` or `/join` (the legacy single-tenant routes), THE Platform SHALL redirect the user to `/r/balaji-library` to preserve backward compatibility with existing printed QR codes.
4. THE Platform SHALL serve a confirmation page at `/application-submitted/:orgSlug/:memberCode` that polls Supabase for the member's approval status in real time and shows a confetti animation when status transitions to `'APPROVED'`.
5. THE Platform SHALL serve a public status lookup page at `/status` and `/status/:orgSlug` where a visitor can enter a Member Code or mobile number to retrieve their membership status.
6. THE Platform SHALL serve a Digital_Card page at `/card/:orgSlug/:memberCode` that renders the Organisation-branded card, supports PDF download, and supports print.
7. THE Platform SHALL serve a QR_Standee page at `/admin/qr` that generates a QR code pointing to `/r/:orgSlug` for the authenticated Owner's Organization.
8. THE Platform SHALL serve an org settings page at `/admin/settings` where the Owner can update their Organization profile, manage Membership_Plans, and customise the Card_Theme.
9. WHEN a user navigates to `/card/:memberId` (the legacy single-tenant card URL), THE Platform SHALL redirect the user to the equivalent `/card/balaji-library/:memberId` URL.
10. THE Platform SHALL serve a catch-all route that redirects unrecognised paths to `/`.

---

### Requirement 7: Dynamic MembershipForm Component

**User Story:** As a member applicant, I want the registration form to show only the fields and plans relevant to the Organisation I am joining, so that I am not confused by irrelevant options.

#### Acceptance Criteria

1. WHEN the `MembershipForm` component mounts on `/r/:orgSlug`, THE Platform SHALL fetch the Organization record and its active Membership_Plans from Supabase using the Supabase_Client with Anon credentials.
2. THE `MembershipForm` SHALL render plan options exclusively from the fetched `membership_plans` rows for the Organisation; no plan names or prices SHALL be hardcoded in the component.
3. WHEN the Organisation's `card_theme.customFieldsConfig` enables `seatNumber`, THE `MembershipForm` SHALL render a Seat Number input field.
4. WHEN the Organisation's `card_theme.customFieldsConfig` enables `shift`, THE `MembershipForm` SHALL render a Shift selector.
5. WHEN the Organisation's `card_theme.customFieldsConfig` enables `batchName`, THE `MembershipForm` SHALL render a Batch Name input field.
6. WHEN the Organisation's `card_theme.customFieldsConfig` enables `course`, THE `MembershipForm` SHALL render a Course input field.
7. WHEN the Organisation's `card_theme.customFieldsConfig` enables `fitnessGoal`, THE `MembershipForm` SHALL render a Fitness Goal input field.
8. WHEN the Organisation's `card_theme.customFieldsConfig` enables `bloodGroup`, THE `MembershipForm` SHALL render a Blood Group selector.
9. WHEN a member submits the form, THE `MembershipForm` SHALL insert a new row into the `members` table via the Supabase_Client with `status = 'PENDING'` and store the enabled Custom_Field values in the `custom_data` JSONB column.
10. WHEN a member's form submission succeeds, THE Platform SHALL navigate to `/application-submitted/:orgSlug/:memberCode` where `:memberCode` is the value returned from the Supabase insert.
11. IF the Supabase insert fails due to a network or RLS error, THE `MembershipForm` SHALL display a user-readable error message and preserve all entered form values so the applicant does not need to retype them.

---

### Requirement 8: Dynamic MembershipCard Component

**User Story:** As a member, I want my Digital_Card to display my Organisation's own branding (name, logo, colours, address) rather than "Balaji Library" branding, so that my card accurately represents the business I joined.

#### Acceptance Criteria

1. WHEN the `MembershipCard` component renders for a given `orgSlug`, THE Platform SHALL fetch the Organization's `name`, `phone`, `address`, `logo_url`, and `card_theme` from Supabase.
2. THE `MembershipCard` header SHALL use the Organization's `card_theme.headerColor` as its background colour; no colour SHALL be hardcoded in the component.
3. THE `MembershipCard` footer SHALL use the Organization's `card_theme.footerColor` as its background colour and SHALL display the Organization's `address`; no address text SHALL be hardcoded.
4. THE `MembershipCard` SHALL display the Organization's `name` and `phone`; the strings "Balaji Library", "9806248236", "9630852930", and the Hindi address SHALL not appear as hardcoded literals in the component.
5. WHEN `card_theme.showPhoto` is `true` and the member's `photo_url` is non-null, THE `MembershipCard` SHALL render the member's photo.
6. WHEN `custom_data` contains a `seatNumber` value, THE `MembershipCard` SHALL display it in the card body.
7. WHEN `custom_data` contains other enabled Custom_Field values, THE `MembershipCard` SHALL display each enabled field that has a non-null value.
8. THE `MembershipCard` SHALL include a scannable QR code encoding the card's public URL (`/card/:orgSlug/:memberCode`) for identity verification.
9. THE `MembershipCard` SHALL support PDF download using the existing `jsPDF` and `html-to-image` pipeline.
10. THE `MembershipCard` SHALL support in-browser print triggered by a "Print" button.

---

### Requirement 9: Mobile-First Admin Dashboard

**User Story:** As a business owner operating primarily from a smartphone, I want a dashboard that is fully usable on a small screen and gives me instant insight into who needs attention, so that I can approve or reject members and chase fee payments without needing a laptop.

#### Acceptance Criteria

1. THE Dashboard SHALL display six summary statistics: Total Members, Active Members, Pending Approval, Expiring Soon (members whose `valid_till` is within 7 days), Expired Members, and Fee Pending (members with `payment_status = 'PENDING'` or `'PARTIAL'`).
2. THE Dashboard SHALL provide filter tabs: ALL, PENDING APPROVAL, ACTIVE, EXPIRING SOON, EXPIRED, and FEE PENDING; selecting a tab SHALL filter the member list to that category.
3. THE Dashboard SHALL provide a search input that filters the displayed member list by full name, Member Code, mobile number, and any enabled Custom_Field value (e.g. seat number or batch name).
4. WHEN an Owner clicks Approve on a pending member, THE Platform SHALL update the member's `status` to `'APPROVED'`, set `approved_at` to the current timestamp, and reflect the change in the UI without a full page reload.
5. WHEN an Owner clicks Reject on a pending member, THE Platform SHALL update the member's `status` to `'REJECTED'` and reflect the change in the UI without a full page reload.
6. WHEN an Owner clicks "Mark Fee Paid" on a member, THE Platform SHALL update the member's `payment_status` to `'PAID'` and reflect the change in the UI without a full page reload.
7. WHEN an Owner clicks "Renew" on a member, THE Platform SHALL extend `valid_till` by the member's current plan `duration_months` from the current date, set `payment_status` to `'PAID'`, and reflect the change in the UI without a full page reload.
8. WHEN an Owner clicks "Share via WhatsApp" for a member, THE Platform SHALL open a `wa.me` URL pre-filled with a message containing the member's name and the full Digital_Card URL.
9. WHEN an Owner clicks "Export CSV", THE Platform SHALL download a CSV file containing all currently-filtered member records with columns: Member Code, Full Name, Guardian Name, Mobile, Plan Name, Fee Amount, Payment Status, Joining Date, Valid Till, Status, and all enabled Custom_Field values.
10. THE Dashboard layout SHALL be fully functional at viewport widths of 320 px and above, using a stacked card layout on mobile and a table layout at `lg` breakpoint and above.
11. THE Dashboard SHALL use Supabase Realtime subscriptions to automatically push new member insertions to the Owner's browser without requiring a manual refresh.
12. WHEN a Supabase Realtime event is received for the Owner's Organization, THE Dashboard SHALL merge the new or updated member record into the displayed list without discarding the active filter or search query.

---

### Requirement 10: Organisation Settings Page

**User Story:** As a business owner, I want to update my business profile, manage membership plans, and tweak my card's colour scheme after the initial setup, so that my account stays accurate as my business evolves.

#### Acceptance Criteria

1. THE Platform SHALL serve `/admin/settings` as a protected route accessible only to authenticated Owners.
2. WHEN an Owner loads `/admin/settings`, THE Platform SHALL pre-populate all form fields with the Organisation's current values fetched from Supabase.
3. WHEN an Owner submits updated profile information (name, tagline, phone, address, logo), THE Platform SHALL issue an `UPDATE` on the `organizations` row and display a success confirmation.
4. WHEN an Owner adds a new Membership_Plan on the settings page, THE Platform SHALL insert a row into `membership_plans` and immediately reflect the new plan in the plan list.
5. WHEN an Owner toggles a Membership_Plan's active state, THE Platform SHALL update the `is_active` column on that plan row; deactivated plans SHALL no longer appear in the public `MembershipForm`.
6. WHEN an Owner updates the Card_Theme colours or the `showPhoto` toggle, THE Platform SHALL update the `card_theme` JSONB column on the `organizations` row and show a live preview of the `MembershipCard` component reflecting the new theme.

---

### Requirement 11: Member Code Generation

**User Story:** As a business owner, I want each new member to receive a sequential, human-readable Member Code unique within my Organisation, so that I can reference members by a stable, short ID.

#### Acceptance Criteria

1. WHEN a new member row is inserted into the `members` table, THE Platform SHALL assign a `member_code` value formatted as `MEM` followed by a zero-padded 5-digit integer (e.g. `MEM00001`, `MEM00002`).
2. THE `member_code` SHALL be sequential per `organization_id`; two different Organisations MAY have members sharing the same `member_code` value, but within one Organisation each `member_code` SHALL be unique.
3. THE `supabase/schema.sql` file SHALL implement the Member Code generation logic as a Postgres function and trigger so that the value is assigned server-side, not by client code.
4. FOR ALL valid member insertions across any two concurrent sessions inserting into the same Organization, THE member_code values assigned SHALL be unique with no duplicates (sequential uniqueness under concurrency).

---

### Requirement 12: Public Organization Profile Resolution

**User Story:** As a member or visitor, I want `/r/:orgSlug` to load quickly and display the correct Organisation's branding, so that I am confident I am registering with the right business.

#### Acceptance Criteria

1. WHEN a user navigates to `/r/:orgSlug`, THE Platform SHALL query the `organizations` table using the Anon Supabase_Client with a filter on `slug = orgSlug`.
2. IF no Organization is found for the given `orgSlug`, THE Platform SHALL display a "Organisation not found" error page with a link back to `/`.
3. WHEN the Organization is found, THE Platform SHALL render the `MembershipForm` pre-branded with the Organization's name, theme colours, and active plans.
4. THE Platform SHALL load the Organization record and its active plans in a single page-level data-fetch before rendering the form, to avoid layout shift from sequential loading.

---

### Requirement 13: Backward Compatibility for Legacy URLs

**User Story:** As a library member who has already saved the old QR code, I want my existing QR code scan to still work after the migration, so that I do not receive a broken page.

#### Acceptance Criteria

1. WHEN a user navigates to `/register`, THE Platform SHALL issue a client-side redirect to `/r/balaji-library` with HTTP-equivalent `replace` behaviour (no browser-history entry for `/register`).
2. WHEN a user navigates to `/join`, THE Platform SHALL issue a client-side redirect to `/r/balaji-library`.
3. WHEN a user navigates to `/card/:memberId` where `:memberId` does not contain a `/`, THE Platform SHALL issue a client-side redirect to `/card/balaji-library/:memberId`.
4. WHEN a user navigates to `/application-submitted` without an `orgSlug` and `memberCode` path segment, THE Platform SHALL redirect to `/`.
5. THE Platform SHALL preserve a `balaji-library` slug in the `organizations` table corresponding to the original Balaji Library Organisation.

---

### Requirement 14: Supabase Storage for Organisation Assets

**User Story:** As a business owner, I want to upload my organisation's logo and have it appear on member cards and the registration page, so that my branding is consistent.

#### Acceptance Criteria

1. THE Platform SHALL use the Supabase Storage bucket `org-assets` for all Organisation logo uploads.
2. WHEN an Owner uploads a logo image on the settings page or onboarding wizard, THE Platform SHALL upload the file to `org-assets/{org_id}/logo.{ext}` and update the `logo_url` column on the `organizations` row.
3. THE `org-assets` bucket SHALL be configured with public read access so that logos render on the `MembershipCard` and registration page without an authenticated Supabase session.
4. WHEN an Owner's authenticated session attempts to write to a path outside `org-assets/{owner_org_id}/`, THE Supabase Storage policy SHALL deny the operation.
5. IF an Owner uploads a file with a MIME type that is not `image/png`, `image/jpeg`, `image/webp`, or `image/svg+xml`, THE Platform SHALL reject the upload with a user-readable error message before the file is sent to Supabase Storage.

---

### Requirement 15: Dark / Light Mode and Responsive Design

**User Story:** As a user on any device, I want the Platform to respect my system colour-scheme preference and render correctly on screens from 320 px wide up to 1920 px wide, so that the experience is comfortable regardless of my environment.

#### Acceptance Criteria

1. THE Platform SHALL implement dark and light mode using Tailwind v4's `dark:` variant, controlled by the existing `ThemeContext` toggle mechanism.
2. THE Platform SHALL apply dark-mode variants to all new pages and components introduced by this migration (SaaS_Landing, `/signup`, `/login`, `/onboarding`, `/r/:orgSlug`, `/card/:orgSlug/:memberCode`, `/admin/settings`, and the upgraded Dashboard).
3. THE Dashboard SHALL render the member list as stacked cards on viewports narrower than the Tailwind `lg` breakpoint (1024 px) and as a data table at `lg` and above.
4. WHEN a user resizes the browser window across the `lg` breakpoint, THE Platform SHALL switch between the card layout and the table layout without a page reload.
5. THE Platform SHALL meet a Lighthouse mobile performance score of 70 or above on the `/r/:orgSlug` and `/card/:orgSlug/:memberCode` pages when tested against a production Vercel deployment.

---

### Requirement 16: Parser and Serializer Round-Trip for Custom Data

**User Story:** As a developer, I want the JSONB `custom_data` field to serialize and deserialize correctly so that no Custom_Field values are silently lost between form submission, database storage, and card rendering.

#### Acceptance Criteria

1. THE Platform SHALL serialize all enabled Custom_Field values into a `custom_data` JSONB object before inserting into the `members` table.
2. WHEN a `members` row is read back from Supabase, THE Platform SHALL deserialize the `custom_data` JSONB object and make each enabled field available to the rendering component by its field key.
3. THE Pretty_Printer SHALL format a `custom_data` object back into a flat display string suitable for the `MembershipCard` and Dashboard detail view.
4. FOR ALL valid `custom_data` objects produced by the `MembershipForm`, parsing the stored JSONB then formatting for display then parsing again SHALL produce a structurally equivalent object (round-trip property): no field keys or values SHALL be mutated or dropped.
