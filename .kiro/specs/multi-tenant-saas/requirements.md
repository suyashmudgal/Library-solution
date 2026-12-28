# Requirements Document

## Introduction

CardMaker is currently a single-tenant membership card system built for one specific business (Balaji Library) using Google Sheets as its backend. This feature transforms it into a production-ready, mobile-first Multi-Tenant SaaS Platform where any business owner — library, gym, coaching institute, sports academy — can sign up, onboard their organisation, and immediately run their own branded digital membership card system. The backend moves entirely to Supabase (Auth + PostgreSQL + Storage), all Google Sheets and Apps Script dependencies are removed, and the routing becomes tenant-aware via organisation slugs.

## Glossary

- **Platform**: The CardMaker SaaS application hosted at cardmakers.vercel.app.
- **Organization**: A business entity (library, gym, coaching centre, etc.) registered on the Platform, identified by a unique slug.
- **Owner**: The authenticated business user who created and administers their Organization.
- **Member**: A person who has submitted a membership registration request to an Organization.
- **Supabase_Client**: The `@supabase/supabase-js` browser client initialised from `src/lib/supabaseClient.js`.
- **Auth_Service**: The module at `src/services/authService.js` that wraps Supabase Auth.
- **Membership_Service**: The module at `src/services/membershipService.js` that wraps Supabase data operations.
- **Slug**: A URL-safe, lowercase, hyphen-separated unique identifier for an Organization (e.g. `balaji-library`).
- **Org_Route**: Any page under `/r/:orgSlug` or `/admin` that is scoped to a specific Organization.
- **RLS**: Row-Level Security policies on Supabase PostgreSQL tables.
- **Card_Theme**: A JSONB object storing `headerColor`, `footerColor`, `accentColor`, `showPhoto`, and `customFieldsConfig` for an Organization's branded card.
- **Member_Code**: A sequential, human-readable identifier scoped per Organization (e.g. `MEM00001`).
- **Custom_Data**: A JSONB column on the `members` table that stores business-type-specific fields (seat number, batch, fitness goal, etc.).
- **Onboarding_Wizard**: The two-step protected page at `/onboarding` that collects Organization details after a new Owner signs up.
- **Balaji_Preset**: A pre-filled onboarding template that replicates the existing Balaji Library configuration so the current workflow is preserved.

---

## Requirements

### Requirement 1: Remove Google Sheets and Apps Script Dependency

**User Story:** As a developer, I want all Google Sheets and Apps Script runtime dependencies removed from the codebase, so that the Platform operates entirely from Supabase without any external Google services.

#### Acceptance Criteria

1. THE Platform SHALL include `@supabase/supabase-js` as a runtime dependency in `package.json`.
2. WHEN the React application starts, THE Platform SHALL NOT make any network request to a `script.google.com` URL.
3. THE Platform SHALL NOT reference `VITE_GOOGLE_APPS_SCRIPT_URL` or `VITE_GOOGLE_SHEET_URL` in any source file under `src/`.
4. WHEN the `google-apps-script` folder is processed, THE Platform SHALL archive or remove it without deleting any other source files.
5. THE Platform SHALL provide an updated `.env.example` containing exactly `VITE_APP_URL`, `VITE_SUPABASE_URL`, and `VITE_SUPABASE_ANON_KEY` as the required environment variables.
6. THE Supabase_Client SHALL be initialised in `src/lib/supabaseClient.js` using `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`, and SHALL return `null` if either variable is missing rather than throwing an unhandled error.

---

### Requirement 2: Supabase Database Schema

**User Story:** As an Owner, I want a well-structured, multi-tenant database schema, so that my Organization's data is completely isolated from every other tenant's data.

#### Acceptance Criteria

1. THE Platform SHALL provide a migration file at `supabase/schema.sql` that creates the `organizations`, `membership_plans`, and `members` tables with the column definitions described in the design document.
2. WHEN a row is inserted into `members`, THE Platform SHALL automatically generate a sequential `member_code` scoped to that Organization (e.g. `MEM00001`, `MEM00002`) via a PostgreSQL trigger, without requiring client-side code to supply the code.
3. THE Platform SHALL define RLS policies such that an anonymous caller can SELECT an Organization row only by its `slug`.
4. THE Platform SHALL define RLS policies such that an anonymous caller can SELECT `membership_plans` rows only for Organizations whose `slug` they have already resolved.
5. THE Platform SHALL define RLS policies such that an anonymous caller can INSERT a row into `members` only with `status = 'PENDING'`.
6. THE Platform SHALL define RLS policies such that an anonymous caller can SELECT a `members` row by supplying the correct `member_code` or `mobile` together with the correct `organization_id`.
7. THE Platform SHALL define RLS policies such that an authenticated Owner can perform full CRUD operations only on `organizations`, `membership_plans`, and `members` rows where `organization_id` or `owner_id` matches `auth.uid()`.
8. THE Platform SHALL define a Supabase Storage bucket named `org-assets` with public read access and authenticated-owner-only write access.

---

### Requirement 3: Supabase Auth and Business Onboarding

**User Story:** As a new business owner, I want to register with email and password, then set up my organisation through a guided wizard, so that I can start issuing membership cards immediately without technical help.

#### Acceptance Criteria

1. THE Auth_Service SHALL use Supabase Auth `signUp` for new business owner registration, persisting the session via Supabase's built-in session management.
2. THE Auth_Service SHALL use Supabase Auth `signInWithPassword` for Owner login and SHALL persist the session across browser reloads.
3. WHEN an Owner logs out, THE Auth_Service SHALL call Supabase Auth `signOut` and clear all local session state.
4. THE Platform SHALL provide a `/signup` page where a new Owner submits email and password; WHEN the form is submitted with valid credentials, THE Platform SHALL create a Supabase Auth user and redirect the Owner to `/onboarding`.
5. WHEN an authenticated Owner visits `/onboarding` and an Organization row already exists for their `auth.uid()`, THE Platform SHALL redirect them to `/admin` without displaying the wizard.
6. THE Onboarding_Wizard SHALL collect in Step 1: Business Name, editable auto-generated Slug, Business Type (one of: Library/Study Room, Gym/Fitness Centre, Coaching Institute, Sports/Dance Academy, Other), Contact Phone, and Address.
7. THE Onboarding_Wizard SHALL collect in Step 2: Card header color, footer color, and accent color (via color presets and a custom color picker), at least one Membership Plan (name, duration in months, price), and a toggle for custom fields whose options are pre-populated based on the Business Type selected in Step 1.
8. WHEN an Owner selects "Library/Study Room" as Business Type, THE Platform SHALL pre-populate custom field toggles for "Seat Number" and "Shift".
9. WHEN an Owner selects "Coaching Institute", THE Platform SHALL pre-populate custom field toggles for "Batch" and "Course".
10. WHEN an Owner selects "Gym/Fitness Centre", THE Platform SHALL pre-populate custom field toggles for "Fitness Goal" and "Blood Group".
11. WHEN the Onboarding_Wizard Step 2 is submitted, THE Platform SHALL create one Organization row and the submitted Membership Plan rows atomically.
12. THE Platform SHALL seed a "Balaji_Preset" template that pre-fills the Onboarding_Wizard with Balaji Library's historical configuration (orange/green theme, four standard library plans, Seat Number and Shift custom fields) so that the existing operator can onboard without re-entering known data.

---

### Requirement 4: Multi-Tenant Dynamic Routing

**User Story:** As a Platform visitor, I want each URL to be scoped to the correct organisation, so that I can register, check status, and view cards without confusion between tenants.

#### Acceptance Criteria

1. THE Platform SHALL route `/` to a SaaS Landing Page that describes CardMaker's value proposition and provides "Start Free" and "Owner Login" calls-to-action, without displaying any single-tenant content.
2. THE Platform SHALL route `/r/:orgSlug` to a Public Member Registration Page that dynamically loads the Organization identified by `:orgSlug` from Supabase and renders its branding and plans.
3. IF an `:orgSlug` is not found in the database, THE Platform SHALL display a user-friendly "Organisation not found" error page at `/r/:orgSlug`.
4. THE Platform SHALL route `/application-submitted/:orgSlug/:memberCode` to a status polling page that queries Supabase for the matching Member record and fires confetti upon approval.
5. THE Platform SHALL route `/status` to a generic member lookup page and SHALL route `/status/:orgSlug` to an org-scoped member lookup page.
6. THE Platform SHALL route `/card/:orgSlug/:memberCode` to a Branded Digital Membership Card page that renders the Organization's `card_theme` and the Member's data.
7. THE Platform SHALL route `/admin` to a protected Owner Dashboard scoped to the authenticated Owner's Organization.
8. THE Platform SHALL route `/admin/qr` to an org-specific QR Standee Generator scoped to the authenticated Owner's Organization.
9. THE Platform SHALL route `/admin/settings` to an Organization settings page where the Owner can edit their Organization profile, manage Membership Plans, and customise their Card Theme.
10. WHEN a request arrives at `/register` or `/join`, THE Platform SHALL redirect the browser to `/r/balaji-library` to maintain backward compatibility with existing shared links and QR codes.
11. THE Platform SHALL protect `/onboarding`, `/admin`, `/admin/qr`, and `/admin/settings` routes so that unauthenticated visitors are redirected to `/login`.

---

### Requirement 5: Dynamic Member Registration Form

**User Story:** As a prospective member, I want to fill in a registration form that shows my organisation's plans and collects only the fields relevant to my organisation type, so that the process feels native to the business I am joining.

#### Acceptance Criteria

1. WHEN the `/r/:orgSlug` page loads, THE Membership_Service SHALL fetch the Organization row and its active `membership_plans` from Supabase using the slug.
2. THE Platform SHALL render the Organisation's `name`, `logo_url`, `phone`, `address`, and `card_theme` colors on the registration page header.
3. THE Platform SHALL populate the plan selector with only the active `membership_plans` rows returned for that Organization.
4. WHEN an Organization's `card_theme.customFieldsConfig` includes a field, THE Platform SHALL render that field as a required input in the registration form.
5. WHEN the registration form is submitted with valid data, THE Membership_Service SHALL insert a `members` row into Supabase with `status = 'PENDING'` and the auto-generated `member_code` returned from the trigger.
6. WHEN a member submits the form, THE Platform SHALL redirect to `/application-submitted/:orgSlug/:memberCode`.
7. IF the mobile number submitted already has an active, unexpired membership for the same Organization, THE Platform SHALL display an error and prevent duplicate submission.

---

### Requirement 6: Dynamic Branded Membership Card

**User Story:** As an approved member, I want my digital card to show my organisation's logo, colors, and my relevant custom fields, so that the card is recognisably from my specific organisation.

#### Acceptance Criteria

1. THE `MembershipCard` component SHALL render the Organization's `name` as the card header title instead of the hardcoded string "Balaji Library".
2. THE `MembershipCard` component SHALL apply the Organization's `card_theme.headerColor` to the card header background.
3. THE `MembershipCard` component SHALL apply the Organization's `card_theme.footerColor` to the card footer background.
4. WHEN the Organization has a `logo_url`, THE `MembershipCard` component SHALL render that image in the card header; WHEN `logo_url` is null, THE component SHALL render a default icon.
5. THE `MembershipCard` component SHALL render the Organization's `address` in the footer instead of the hardcoded Hindi address string.
6. THE `MembershipCard` component SHALL render fields from `member.custom_data` that are listed in the Organization's `card_theme.customFieldsConfig`, using the field labels defined in that config.
7. WHEN a card is rendered for an approved member, THE Platform SHALL allow the member to download the card as a PDF using the existing `downloadCardAsPdf` utility in `src/utils/cardUtils.js`.

---

### Requirement 7: Mobile-First Owner Dashboard

**User Story:** As an Owner, I want a mobile-optimised dashboard that shows real-time stats and lets me act on memberships with a single tap, so that I can manage my business from my phone.

#### Acceptance Criteria

1. THE Admin Dashboard SHALL display six stat cards: Total Members, Active Members, Pending Approvals, Expiring Soon (within 7 days), Expired, and Fee Pending.
2. THE Admin Dashboard SHALL provide filter tabs: ALL, PENDING APPROVAL, ACTIVE, EXPIRING SOON, EXPIRED, and FEE PENDING.
3. THE Admin Dashboard SHALL provide a search input that filters the displayed list by member name, Member Code, mobile number, or any value within `custom_data`.
4. WHEN the Owner taps "Approve" on a PENDING member, THE Membership_Service SHALL update the `members` row in Supabase, setting `status = 'APPROVED'` and `approved_at = now()`.
5. WHEN the Owner taps "Mark Fee Paid" on a member, THE Membership_Service SHALL update `payment_status = 'PAID'` for that member row.
6. WHEN the Owner taps "Renew", THE Membership_Service SHALL extend the member's `valid_till` date by the duration of their current plan.
7. WHEN the Owner taps "WhatsApp Share", THE Platform SHALL open a WhatsApp deep-link URL pre-filled with the card URL for that member.
8. WHEN the Owner taps "Export CSV", THE Platform SHALL generate and download a CSV file containing all currently filtered members with their core fields populated.
9. THE Admin Dashboard SHALL load member data only for the authenticated Owner's Organization, enforced at the RLS level in Supabase.

---

### Requirement 8: Org-Specific QR Standee Generator

**User Story:** As an Owner, I want to generate and print a QR standee that links directly to my organisation's registration page, so that my customers can scan and register without needing to know the URL.

#### Acceptance Criteria

1. WHEN the Owner opens `/admin/qr`, THE Platform SHALL generate a QR code whose target URL is `{VITE_APP_URL}/r/{orgSlug}`.
2. THE QR Standee SHALL render the Organization's `name`, `logo_url`, and `card_theme` colors from Supabase instead of hardcoded "Balaji Library" branding.
3. THE Platform SHALL allow the Owner to download the QR standee as a PNG and as a PDF.
4. THE Platform SHALL allow the Owner to copy the registration link to the clipboard.

---

### Requirement 9: Organisation Settings

**User Story:** As an Owner, I want to edit my organisation's profile, membership plans, and card theme from the settings page, so that I can keep my information up to date without developer assistance.

#### Acceptance Criteria

1. THE Platform SHALL route `/admin/settings` to a settings page visible only to authenticated Owners.
2. WHEN the Owner submits the Organisation Profile form, THE Membership_Service SHALL update the `organizations` row for `auth.uid()` in Supabase.
3. WHEN the Owner adds a new Membership Plan, THE Membership_Service SHALL insert a `membership_plans` row linked to the Owner's `organization_id`.
4. WHEN the Owner deactivates a Membership Plan, THE Membership_Service SHALL set `is_active = false` on that plan row; deactivated plans SHALL NOT appear on the public registration form.
5. WHEN the Owner uploads a logo via `/admin/settings`, THE Platform SHALL upload the file to the `org-assets` Supabase Storage bucket and update `organizations.logo_url` with the resulting public URL.
6. WHEN the Owner changes the Card Theme colors, THE Membership_Service SHALL update `organizations.card_theme` and the change SHALL be reflected the next time any member's card is rendered.

---

### Requirement 10: Application Status Polling

**User Story:** As a member who has just submitted a registration, I want the confirmation page to update automatically when the owner approves my application, so that I know immediately when my card is ready.

#### Acceptance Criteria

1. THE Platform SHALL route `/application-submitted/:orgSlug/:memberCode` to a polling page that immediately fetches the member record from Supabase on mount.
2. WHILE the member's `status` is `'PENDING'`, THE Platform SHALL poll Supabase for the updated record every 6 seconds when the browser tab is visible.
3. WHEN the member's `status` changes to `'APPROVED'`, THE Platform SHALL stop polling and fire a confetti animation using `canvas-confetti`.
4. WHEN the member's `status` is `'APPROVED'`, THE Platform SHALL render a preview of the branded `MembershipCard` and provide Download PDF and Print buttons.
5. WHEN the browser tab becomes hidden, THE Platform SHALL pause polling; WHEN the tab becomes visible again, THE Platform SHALL immediately fetch once and resume polling if still pending.

---

### Requirement 11: Public Member Status Lookup

**User Story:** As a member, I want to look up my membership status by entering my mobile number or Member Code on a public page, so that I can verify my membership without logging in.

#### Acceptance Criteria

1. THE Platform SHALL route `/status/:orgSlug` to an org-scoped status lookup page; `/status` without a slug SHALL display a generic lookup that accepts any Member Code.
2. WHEN a user submits a valid Indian mobile number or Member Code, THE Membership_Service SHALL query Supabase using the RLS-permitted anonymous SELECT for `members`.
3. WHEN matching records are found, THE Platform SHALL display the member's name, plan, joining date, valid-till date, and status badge.
4. WHEN the status is `'APPROVED'`, THE Platform SHALL display a "View Digital Card" button linking to `/card/:orgSlug/:memberCode`.
5. IF no records are found, THE Platform SHALL display a "No membership record found" message.

---

### Requirement 12: Backward Compatibility

**User Story:** As an existing Balaji Library member or admin, I want the old URLs I have bookmarked or printed on QR codes to continue working, so that I am not disrupted by the platform migration.

#### Acceptance Criteria

1. WHEN a browser navigates to `/register`, THE Platform SHALL redirect to `/r/balaji-library` with HTTP 302 semantics (client-side Navigate replace).
2. WHEN a browser navigates to `/join`, THE Platform SHALL redirect to `/r/balaji-library` with HTTP 302 semantics.
3. WHEN a browser navigates to `/card/:memberId` using a legacy single-segment Member ID format, THE Platform SHALL attempt to resolve the member within the `balaji-library` organization and render the card if found.
4. WHEN a browser navigates to `/status` without an org slug, THE Platform SHALL display the existing generic lookup page and accept Balaji Library member codes.
5. THE Platform SHALL preserve the existing dark/light mode toggle backed by `src/context/ThemeContext.jsx` across all new and updated pages.

---

### Requirement 13: Preserved Utility Modules

**User Story:** As a developer, I want the proven date and PDF utility functions to remain unchanged, so that I do not introduce regressions in validity calculation or PDF generation.

#### Acceptance Criteria

1. THE Platform SHALL NOT modify any function signature or business logic within `src/utils/dateUtils.js`.
2. THE Platform SHALL NOT modify any function signature or business logic within `src/utils/cardUtils.js`.
3. WHEN any page or component requires date formatting or validity calculation, THE Platform SHALL import and use the functions from `src/utils/dateUtils.js`.
4. WHEN a membership card PDF is downloaded, THE Platform SHALL use `downloadCardAsPdf` from `src/utils/cardUtils.js`.
