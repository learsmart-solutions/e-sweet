# Account pages under Settings

How the Profile, Food preferences and Help and support pages are put together,
and the shared pieces they use. Each page has its own notes beside this file
(`profile.md`, `food-preferences.md`, `help-and-support.md`), added with that
page.

## How a page gets on screen

1. `src/components/settings/sections.js` lists every section (`key`, `label`,
   `to`). **Do not change a `to`.**
2. `src/pages/Settings.jsx` registers each built page in `sectionPages` by
   section key, and passes it any state it needs through `pageProps[key]`
   (for these pages: `user` and `showToast`).
3. Settings draws a phone tree and a desktop tree, but `SectionBody` mounts a
   page **only in the visible one**. A page never runs twice, so its state,
   overlays and scroll lock can't get out of step when the screen crosses
   1024px. A section with no registered page shows the "coming soon" panel.

To add a page: create it in `src/components/settings/account/`, import it in
`Settings.jsx`, add it to `sectionPages` and, if it needs props, to
`pageProps`.

## Shared building blocks (`src/components/settings/kit/`)

| File | What it is |
| --- | --- |
| `SettingsOverlay.jsx` | One overlay, three looks: desktop dialog, phone full-screen page (`phoneVariant="screen"`), phone bottom sheet (`"sheet"`). Escape closes, Tab is kept inside, page scroll is locked, focus returns to the opener. Props are documented at the top of the file. |
| `SettingsForm.jsx` | `FieldLabel`, `HelperText`, `TextInput`, `TextArea` (both take `invalid`), `Chip` (`selected`), `SectionCard`, `ActionBar`. |
| `icons.jsx` | Inline `currentColor` icons (camera, lock, trash, alert, ...). |

Toasts use the one Settings toast (`settings/Toast.jsx`): call the
`showToast(message, tone)` prop, with `tone` `"info"` (default),
`"success"` or `"error"`. Don't mount a second toast.

These pages also use existing project code: `buttonVariants` and `getInitial`
from `settings/settingsStyles.js`, `FormError`, the validators in
`src/lib/validation.js`, `useMediaQuery` with `DESKTOP_QUERY`, and the router
`Link`.

### Phone layout rule: the pinned action bar

On phones the primary button sits in a bar fixed to the bottom of the screen
(`ActionBar` in `kit/SettingsForm.jsx`). The bar is about 81px tall, and the
phone `<main>` in `Settings.jsx` already has `pb-24` (96px) below the page, so
nothing scrolls under it. If that padding changes, check the bar still fits.

The WhatsApp button would cover the bar, so `App.jsx` hides it on phones for
the routes in `PINNED_BAR_ROUTES`. Add a route there when a new page uses
`ActionBar`.

## Data per account

Anything a page saves belongs to the signed-in account, keyed by email, the
same as `lib/referrals.js` (for example `lib/foodPreferences.js`). A second
person signing up on the same phone must not see the first one's data.

## Testing checklist (every page)

- [ ] Phone width (375 px) and desktop width (1440 px) both match Figma.
- [ ] Signed-out visit to the route shows the signed-out prompt (existing).
- [ ] Keyboard only: every control reachable, visible focus ring, Escape
      closes overlays, focus returns to the button that opened them.
- [ ] Save something, then resize across 1024 px: the other layout shows the
      saved value.
- [ ] `npm run lint` has no new warnings; `npm run build` passes.
