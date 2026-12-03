# Profile (`/settings/profile`)

Figma: "1 · Profile" (phone and desktop frames, plus the photo, change-phone
and delete-account flows).
Code: `src/components/settings/account/ProfilePage.jsx` and
`src/components/settings/account/profile/`.

## What it does

| Part | Behaviour |
| --- | --- |
| Full name | Editable. **Save changes** is enabled only when the name differs from the saved one. Needs at least 2 characters (`getNameError`). Success toast: "Name updated". **Cancel** (desktop) restores the saved name. |
| Photo | Camera badge or "Change photo". Phone: bottom sheet (Take a photo / Choose from gallery / Remove photo) that saves on pick. Desktop: dialog with a drop zone, preview and **Save photo**. JPG or PNG, up to 5 MB; shrunk to a 256 px square JPEG and stored as a data URL. A bad file shows a toast and the label "Upload failed · Try again". |
| Phone number | Read-only with a lock. **Change** opens the three-step flow below. |
| Email address | Read-only and required, with no Change button. Helper: "To change it, contact support." Orders and coupons are keyed by email, so changing it would orphan them. |
| Delete account | Phone: red text link. Desktop: red-outlined card. Opens a confirm ("Keep my account" is focused first). Deleting clears the orders, saved addresses, referral credit and coupons, food preferences, notification choices and the account, then signs the person out; the bag is kept. The dialog's list and the desktop card's sentence come from `DELETED_WITH_ACCOUNT` / `DELETED_SUMMARY`, so they say exactly that. |

### Change phone number (`ChangePhoneFlow.jsx`)

1. **Step 1 of 3, confirm it's you.** A code goes to the **current** number.
   "No access to this number?" switches to **Confirm by email**: a link is
   sent to the account email (shown masked, `a•••@gmail.com`), and
   "I've opened the link" continues.
2. **Step 2 of 3, new number**, typed without `+234` and without the leading
   0 (e.g. `806 555 0192`). Validated with `getPhoneError`; the current number
   is rejected. **Send code**.
3. **Step 3 of 3, code to the new number.** **Verify and save**.

Every code step: six boxes (type, paste, SMS autofill, Backspace and arrow
keys all work); a wrong code shows "That code doesn't match... N tries left"
and the button becomes **Try again**; 3 wrong codes lock the boxes until a new
code is requested; **Resend code** after 45 s. The current number stays active
until step 3 succeeds.

### Prototype limits (read before demoing)

- **No SMS or email is sent.** `src/lib/verification.js` is a stand-in (the
  same pattern as `lib/referrals.js`): any code is checked against
  **`123456`** (`DEMO_CODE`), and the email link always counts as opened.
  Replace the bodies of `requestCode`, `checkCode`, `requestEmailLink` and
  `checkEmailLink` when the API exists; the UI doesn't need to change.
- Data lives in `localStorage` through `StoreContext` (like signup/login).
  Saved addresses aren't per account yet, so deleting an account clears all
  addresses on the device.
- The photo shows on this page only. `SettingsSidebar` and `ProfileSummary`
  still draw the initial; switch them to `kit/Avatar.jsx` to show the photo there.
- The referral code is saved the first time it's made, so renaming yourself
  doesn't change a code you've already shared.

## Data and store changes

`src/context/StoreContext.jsx` gained two functions:

```js
updateProfile({ name, phone, photo })  // any subset; anything else is ignored
deleteAccount()
```

`updateProfile` updates the signed-in `user` **and** the saved account record,
otherwise the old values would return the next time the person logs in.
`login` now also restores `photo`. `deleteAccount` calls `clearOrders`,
`clearReferralAccount` and `clearFoodPreferences` for the account's email.

New helpers: `src/lib/verification.js` (codes, email link, 45 s resend,
3 attempts), `src/lib/photo.js` (validate, crop, shrink).

## Design decisions to confirm

- Save is disabled until something changes (Figma shows it enabled).
- The "confirm it's you" and "Confirm by email" screens aren't in Figma yet.
- The phone helper says "For order updates and riders". Figma says "You log
  in with this number", but login is by email today.

## Manual test script

1. Sign up, open Settings, Profile. Name is prefilled; Save is disabled.
2. Edit the name; Save enables; save; toast; the sidebar shows the new name.
3. Clear the name; Save; the error shows under the field.
4. Change phone: send a code to the current number, `000000` three times
   (locks), resend, `123456`. Enter an invalid number (error), your current
   number (error), a new valid number; `123456` saves.
5. Change phone again, choose "No access to this number?", email a link,
   "I've opened the link", and finish with a new number.
6. Photo: upload a PNG, a 6 MB image (error), a `.gif` (error); remove it.
7. Log out and in again: name, phone and photo persisted.
8. Save an address, a food preference and an order, then delete the account:
   you are signed out. Sign up again with the same email: none of them are
   there, and there's no referral credit.
9. Save a new name, then resize the window across 1024px: the other layout
   shows the saved name and Save is disabled.
