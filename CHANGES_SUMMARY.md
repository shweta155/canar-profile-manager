# Project Changes & Fix Summary

This document outlines the bug fixes, validation updates, and feature improvements made to the Canar Profile Management application, along with the reason behind each change.

---

## 1. Profile Save Flow & Database Schema Updates

### What changed
- Updated `shared/profile.ts`, `shared/schema.ts`, `server/storage.ts`, `server/db.ts`, and `client/src/lib/section-draft.ts`.
- Added migration `migrations/003_validation_fields.sql` with optional columns for:
  - **Education**: `cgpa`, `cgpa_scale`, `percentage`
  - **Projects**: `role`, `technologies`, `github_url`, `start_date`, `end_date`
  - **Work Experience**: `employment_type`, `location`, `start_date`, `end_date`, `currently_working`
- Disabled the Personal Information save button while a request is in flight (`busy` state) and ensured boolean flags (`pursuing`, `currentlyWorking`) are compared accurately when building section payloads.

### Why it was needed
- Saving sections with optimistic-concurrency `expected` snapshots needed to pass strict schema validation without triggering `Unrecognized key(s) in object: 'expected'` errors.
- Rapid double-clicks on save buttons could trigger duplicate requests.
- The new UI fields (CGPA, grading scale, percentage, employment type, location, project role, technologies, GitHub URL, start/end dates) needed corresponding database columns and migrations so saved data persists across page refreshes.

---

## 2. Form & Input Validation

### What changed
- **Personal Information** (`shared/profile.ts`, `client/src/pages/profile-builder-page.tsx`):
  - Restricted **Full name** to letters and spaces only (no digits or special characters).
  - Made **Phone** required, added a country code dropdown, restricted input to digits only, and enforced 10-digit validation for India (`+91`).
  - Added format checks for **LinkedIn** profile URLs, **GitHub** profile URLs, **Website** HTTP/HTTPS URLs, **Professional title** (max 100 chars), and **Location** (max 150 chars).
- **Education, Skills, Experience & Projects** (`client/src/components/record-fields.tsx`, `client/src/lib/section-draft.ts`):
  - **Skills**: 1–50 character limit, support for technical names (`C++`, `C#`, `.NET`, `Node.js`, `React.js`), proficiency validation, and case-insensitive duplicate prevention.
  - **Education**: Minimum 2 characters for Institution, CGPA validated against the selected scale (`4` or `10`), Percentage validated between `0` and `100`, and `End Year` disabled with a blocked cursor and helper message when `Currently Pursuing` is checked.
  - **Work Experience**: Marked `Start Date` as required, blocked future dates, validated `End Date >= Start Date`, and hid `End Date` when `Currently Working` is checked.
  - **Projects**: Made all fields required except `Project URL` and `GitHub URL`, validated GitHub repository URLs, prevented duplicate technologies, and validated `End Date >= Start Date`.
  - Updated duration placeholders to `"e.g. 1 year, 2 years 6 months"`.
- **UI Polish**:
  - Added inline error messages directly below each field with red border highlighting.
  - Fixed `<select>` dropdown arrow alignment using `appearance-none` and a right-aligned `ChevronDown` icon so arrows do not wrap to a second line.
  - Added click-to-open calendar behavior (`showPicker()`) and a `Calendar` icon on date inputs.

### Why it was needed
- Previously, invalid inputs were either accepted or only caught after clicking Save with a generic top-level error. Field-level validation gives immediate feedback and keeps frontend and backend rules aligned.
- Native `<select>` and `<input type="date">` elements had layout/usability issues in the browser (wrapping dropdown arrows and small calendar click targets).

---

## 3. Word Limits & Preview Expansion

### What changed
- Added `MAX_DESCRIPTION_WORDS = 200` and `limitWords` in `shared/profile.ts` for **Professional bio**, **Key responsibilities & achievements**, and **Project description**.
- Added a live `X / 200 words` counter below each textarea that turns red (along with the textarea border) when the 200-word limit is reached, and prevents typing or pasting past 200 words.
- Updated `ExpandableText` (`client/src/components/expandable-text.tsx`) and `client/src/pages/public-profile-page.tsx` to collapse long text after **50 words** (or `limit * 8` characters for unspaced strings) with a **See More / See Less** toggle.

### Why it was needed
- Long descriptions needed a hard 200-word cap enforced consistently on both the client and server, while keeping the Profile Preview page readable by collapsing descriptions past 50 words.

---

## 4. Authentication & Tab-Scoped Session Persistence

### What changed
- Updated `client/src/pages/auth-minimal.tsx` and `server/auth.ts`:
  - Added **Show / Hide** toggle buttons on **Password** and **Confirm password** fields.
  - Restricted **Email** on Login, Signup, and Profile updates to `@gmail.com` addresses.
  - Added a 30-character limit on **Username** during signup and marked required fields with `*`.
  - Removed duplicate form-level error text on Login/Signup so each error appears once under its field.
  - Added HMAC-signed auth tokens returned on login/registration, stored in `sessionStorage` (`canar_auth_token`), sent via `Authorization: Bearer <token>`, and cleared on logout or `401`.

### Why it was needed
- In local `--demo` mode, refreshing the browser could drop the session and force the user to log in again. Storing the token in `sessionStorage` keeps the user logged in across page refreshes while the tab is open and clears automatically when the tab is closed.

---

## 5. Resume / CV Upload & Preview

### What changed
- Added `allowedExtensions={[".pdf", ".doc", ".docx"]}` to `CVUpload` in `client/src/components/file-upload.tsx`.
- Updated `server/routes.ts` (`/uploads/:filename`) to serve PDFs inline when `?inline=1` is passed.
- In **Edit Profile** (`client/src/pages/profile-builder-page.tsx`), added a status box below the CV uploader showing the uploaded filename, a **Preview Resume** modal button, and a **Download CV** button.
- In **Profile Preview** (`client/src/pages/public-profile-page.tsx`), added a **Resume / CV** section displaying the file name, a **Full Preview** modal button, and a **Download Resume / CV** button.

### Why it was needed
- Users had no clear confirmation of which resume file was uploaded, and PDFs could not be previewed in a modal because the server always forced `Content-Disposition: attachment`.

---

## 6. Toast Notifications & Confirmation Flows

### What changed
- Moved `ToastViewport` in `client/src/components/ui/toast.tsx` to the **top-right** (`top-0 right-0`).
- Updated `client/src/components/ui/toaster.tsx` and `client/src/hooks/use-toast.ts` so toasts auto-dismiss after **3.5 seconds**.
- Replaced native browser `alert()` / `confirm()` popups in `client/src/pages/debug-auth.tsx`, `publish()` (`profile-builder-page.tsx`), and `client/src/hooks/use-unsaved-changes.ts` with top-right toasts (including a **Discard & Leave** action for unsaved changes).

### Why it was needed
- Native browser `alert` and `confirm` dialogs interrupt the UI, and bottom-right toasts stayed visible too long.

---

## 7. Subscription Switching & Demo Razorpay Checkout

### What changed
- Updated `server/billing.ts`, `server/routes.ts`, `client/src/hooks/use-checkout.ts`, `client/src/components/modals/credit-topup-modal.tsx`, and `client/src/pages/subscription-page.tsx`.
- Added `client/src/components/modals/razorpay-demo-modal.tsx` with UPI, Card, and Netbanking demo tabs, **Pay Now** (`POST /api/subscription/demo-pay`), and **Simulate Failure**.
- Added an **Active subscription found** dialog when a subscribed user selects a plan, letting them choose between **Upgrade / Switch**, **Cancel current plan**, or **Keep current plan**.

### Why it was needed
- When running locally in `--demo` mode without Stripe keys, checkout previously showed "Payments are unavailable" and blocked testing plan purchases and upgrades.
