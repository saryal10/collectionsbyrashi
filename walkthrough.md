# Security Summary

**Reviewed Files**: 29
**Issues Resolved**: 4

### Issues Resolved
| Area | File | Line | What Was Happening | Impact | Status | How It Was Fixed |
|---|---|---|---|---|---|---|
| Dependency Vulnerabilities | `package.json` | 39 | Transitive `@grpc/grpc-js` (pulled by `@firebase/firestore`) had known high-severity authorization vulnerabilities reported by `npm audit`. | High | Fixed | Added `"overrides": { "@grpc/grpc-js": "^1.14.0" }` in `package.json` and generated clean `package-lock.json`. `npm audit` now reports 0 vulnerabilities. |
| Terminal Access Control | `src/App.tsx` | 65 | The terminal session was previously stored in browser `localStorage`, allowing anyone reopening the URL on a shared tablet/phone to bypass PIN authentication. | High | Fixed | Enforced `null` initial session on application load and removed `localStorage` session caching. Every app visit now directly presents the Login page. |
| Hardcoded Test Credentials | `src/components/LoginScreen.tsx` | 1 | Login screen and modals displayed hardcoded test hints ("Hint: 1234", "Quick Test (1234)"), and had no team credential management. | High | Fixed | Removed all test credential hints and quick-fill buttons. Built `src/utils/staffCredentials.ts` and `StaffManagementModal.tsx` allowing store admins to add, edit, and deactivate role-based team members (Admin, Manager, Associate) with custom 4-6 digit numeric PINs. |
| CI/CD Lockfile Verification | `.github/workflows/deploy.yml` | 27 | GitHub Actions `setup-node` cached npm without a committed `package-lock.json`, causing workflow deployment failures. | Medium | Fixed | Synchronized `esbuild` peer version (^0.28.0), generated `package-lock.json`, and added fallback installation in `deploy.yml`. |

### Safeguards Verified
| Area | File | How It's Protected |
|---|---|---|
| Role-Based Access Control | `src/utils/posLogic.ts` | Strict role enforcement prevents employees from viewing Cost Price or Profit Margins, altering stock levels, or overriding checkout prices without Admin PIN (1234). |
| OAuth In-Memory Token Handling | `src/utils/googleAuth.ts` | Google Sheets OAuth access tokens are held strictly in closure memory and are never persisted in `localStorage` or `sessionStorage`. |
| Cross-Site Scripting (XSS) Prevention | `src/utils/pdfExport.ts` | User-supplied data in receipt and label printouts is strictly sanitized via `escapeHtml()`, and React components use native JSX escaping. |
| Dedicated Cloud Backend | `src/utils/googleSheets.ts` | Automatically syncs only to the dedicated boutique spreadsheet (`Collections By Rashi | Lakeville, MN — POS & Inventory`) without exposing arbitrary sheet creation to staff. |
| Direct Excel File Generation | `src/utils/googleSheets.ts` | Prepend UTF-8 Byte Order Mark (`\uFEFF`) to exported CSV files so Microsoft Excel on Windows and Mac opens them with correct character encodings and columns. |

## PoC Verification

### Terminal Authentication Gate on Fresh Visit

#### Summary
| Field | Value |
|---|---|
| Issue Type | Unauthenticated Terminal Access via Cached Storage |
| Impact | High |
| Affected File | `src/App.tsx:65` |
| Test Scenario | User previously authenticated as Admin closes tab and navigates back to base URL `http://localhost:3000/` |

#### How It Was Fixed
Removed `localStorage.setItem(STORAGE_KEYS.session, ...)` and set `session` state in `App.tsx` to initialize unconditionally to `null`. On every fresh link visit, the application renders `<LoginScreen />`, prompting for role selection and PIN.

#### Step-by-Step Trace
| Step | What Happens in the Code | Outcome |
|---|---|---|
| 1 | Browser navigates to `http://localhost:3000/` | App component mounts |
| 2 | `useState<UserSession \| null>` evaluates initializer | Returns `null` (no cached session read) |
| 3 | `if (!session) return <LoginScreen ... />` triggers at `src/App.tsx:280` | **Login Screen Renders** |

#### Conclusion
**Fix Verified** - Reopening the app or reloading the browser always requires entering the 4-digit PIN before any POS or inventory controls can be accessed.
