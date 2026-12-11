import React, { useId, useState } from "react";
import { useStore } from "../../../context/StoreContext";
import { formatPhone, getPersonNameError } from "../../../lib/validation";
import { isApiError } from "../../../lib/api";
import { PHOTO_ERRORS } from "../../../lib/photo";
import Avatar from "../kit/Avatar";
import { buttonVariants } from "../settingsStyles";
import {
  ActionBar,
  FieldLabel,
  HelperText,
  SectionCard,
  TextInput,
} from "../kit/SettingsForm";
import { CameraIcon, LockIcon, TrashIcon } from "../kit/icons";
import FormError from "../../FormError";
import ChangePhoneFlow from "./profile/ChangePhoneFlow";
import DeleteAccountDialog from "./profile/DeleteAccountDialog";
import { DELETED_SUMMARY } from "./profile/deletedWithAccount";
import PhotoPicker from "./profile/PhotoPicker";

// A read-only row (phone, email) with a lock icon and, when it can be
// changed, a red button. `shortLabel` is the phone wording and `longLabel`
// the desktop wording ("Change" vs "Change number"), as drawn in Figma. The
// button's accessible name is `longLabel`, which contains both, so voice
// control works with either visible text.
const LockedField = ({ label, value, shortLabel, longLabel, onChange, helper }) => {
  const labelId = useId();
  const helperId = useId();
  return (
    <div role="group" aria-labelledby={labelId} aria-describedby={helperId}>
      <span id={labelId} className="mb-1.5 block text-[13px] font-bold text-ink">
        {label}
      </span>
      <div className="flex items-center gap-2.5 rounded-[14px] bg-sand/70 px-3.5 py-3">
        <LockIcon size={16} className="text-muted" />
        <span className="min-w-0 flex-1 truncate text-[15px] text-muted">{value}</span>
        {onChange && (
          <button
            type="button"
            onClick={onChange}
            aria-label={longLabel}
            className="shrink-0 text-[13px] font-bold text-tomato hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tomato"
          >
            <span className="lg:hidden">{shortLabel}</span>
            <span className="hidden lg:inline">{longLabel}</span>
          </button>
        )}
      </div>
      <HelperText id={helperId}>{helper}</HelperText>
    </div>
  );
};

/**
 * Settings > Profile (/settings/profile).
 *
 * First and last name are edited in place and saved with "Save changes"
 * (PATCH /api/me). The phone number
 * is read-only here; "Change" starts ChangePhoneFlow, which confirms the
 * current number (or the account email) first and saves on its own. The
 * email can't be changed here (orders and coupons are keyed by it), so it
 * points to support. The photo and "Delete account" act on their own,
 * through a picker and a confirm.
 *
 * Registered in Settings.jsx `sectionPages`, which mounts it once, for the
 * visible `layout`. `showToast` is Settings' shared toast.
 */
const ProfilePage = ({ layout, showToast }) => {
  const { user, updateProfile, deleteAccount } = useStore();
  const isPhone = layout === "phone";
  const firstId = useId();
  const lastId = useId();
  const nameHelpId = useId();

  const [firstName, setFirstName] = useState(user.firstName || "");
  const [lastName, setLastName] = useState(user.lastName || "");
  const [nameErrors, setNameErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [photoOpen, setPhotoOpen] = useState(false);
  const [photoFailed, setPhotoFailed] = useState(false);
  const [phoneOpen, setPhoneOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  // Save is only available once a name has actually changed.
  const dirty =
    firstName.trim() !== (user.firstName || "") || lastName.trim() !== (user.lastName || "");

  const handleSave = async (event) => {
    event.preventDefault();
    if (!dirty || saving) return;
    const problems = {
      first: getPersonNameError(firstName, "first"),
      last: getPersonNameError(lastName, "last"),
    };
    setNameErrors(problems);
    if (problems.first || problems.last) return;
    setSaving(true);
    try {
      const saved = await updateProfile({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
      });
      setFirstName(saved.firstName);
      setLastName(saved.lastName);
      showToast("Name updated", "success");
    } catch (error) {
      if (isApiError(error, "VALIDATION_ERROR") && error.field) {
        setNameErrors({ [error.field === "lastName" ? "last" : "first"]: error.message });
      } else showToast("Your name wasn't saved. Try again.", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleCancel = () => {
    setFirstName(user.firstName || "");
    setLastName(user.lastName || "");
    setNameErrors({});
  };

  const failPhoto = (message) => {
    setPhotoOpen(false);
    setPhotoFailed(true);
    showToast(message || PHOTO_ERRORS.upload, "error");
  };

  const savePhoto = (dataUrl) => {
    updateProfile({ photo: dataUrl });
    setPhotoOpen(false);
    setPhotoFailed(false);
    showToast("Photo updated", "success");
  };

  const removePhoto = () => {
    updateProfile({ photo: null });
    setPhotoOpen(false);
    setPhotoFailed(false);
    showToast("Photo removed", "success");
  };

  const finishPhoneChange = async (phone) => {
    setPhoneOpen(false);
    try {
      await updateProfile({ phone });
      showToast("Phone number updated", "success");
    } catch (error) {
      showToast(
        isApiError(error, "PHONE_TAKEN")
          ? "That number is already used by another account."
          : "Your number wasn't changed. Try again.",
        "error",
      );
    }
  };

  const saveButton = (
    <button
      type="submit"
      disabled={!dirty}
      aria-disabled={saving || undefined}
      className={`${buttonVariants.red} w-full disabled:opacity-50 disabled:shadow-none lg:w-auto`}
    >
      Save changes
    </button>
  );

  return (
    <div className="flex flex-col gap-5">
      <form onSubmit={handleSave} noValidate className="flex flex-col">
        <SectionCard className="flex flex-col gap-5 lg:flex-row lg:gap-8">
          <div className="flex flex-col items-center gap-1.5 lg:w-[140px] lg:shrink-0">
            <div className="relative">
              <Avatar name={user.name} photo={user.photo} size={80} />
              <button
                type="button"
                onClick={() => setPhotoOpen(true)}
                aria-label="Change photo"
                className="absolute -bottom-0.5 -right-0.5 grid size-7 place-items-center rounded-full border-2 border-cream bg-ink text-cream-light focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tomato lg:border-cream-light"
              >
                <CameraIcon size={14} />
              </button>
            </div>
            <button
              type="button"
              onClick={() => setPhotoOpen(true)}
              className="text-[13px] font-bold text-tomato hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tomato"
            >
              {photoFailed ? "Upload failed · Try again" : "Change photo"}
            </button>
            <p className="hidden text-center text-[11px] leading-[1.4] text-muted lg:block">
              JPG or PNG, up to 5 MB
            </p>
          </div>

          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <FieldLabel htmlFor={firstId}>First name</FieldLabel>
                  <TextInput
                    id={firstId}
                    value={firstName}
                    autoComplete="given-name"
                    invalid={Boolean(nameErrors.first)}
                    aria-describedby={nameErrors.first ? `${firstId}-error` : nameHelpId}
                    onChange={(event) => {
                      setFirstName(event.target.value);
                      setNameErrors((current) => ({ ...current, first: "" }));
                    }}
                  />
                  <FormError id={`${firstId}-error`}>{nameErrors.first}</FormError>
                </div>
                <div>
                  <FieldLabel htmlFor={lastId}>Last name</FieldLabel>
                  <TextInput
                    id={lastId}
                    value={lastName}
                    autoComplete="family-name"
                    invalid={Boolean(nameErrors.last)}
                    aria-describedby={nameErrors.last ? `${lastId}-error` : nameHelpId}
                    onChange={(event) => {
                      setLastName(event.target.value);
                      setNameErrors((current) => ({ ...current, last: "" }));
                    }}
                  />
                  <FormError id={`${lastId}-error`}>{nameErrors.last}</FormError>
                </div>
              </div>
              {!nameErrors.first && !nameErrors.last && (
                <HelperText id={nameHelpId}>Shown on receipts and to riders</HelperText>
              )}
            </div>

            <LockedField
              label="Phone number"
              value={formatPhone(user.phone)}
              shortLabel="Change"
              longLabel="Change number"
              onChange={() => setPhoneOpen(true)}
              helper={
                <>
                  <span className="lg:hidden">
                    For order updates and riders. Changing it needs a code.
                  </span>
                  <span className="hidden lg:inline">
                    For order updates and riders. We&apos;ll check it&apos;s you, then
                    send a 6-digit code to the new number.
                  </span>
                </>
              }
            />

            <LockedField
              label="Email address"
              value={user.email}
              helper="Used for receipts and account recovery. To change it, contact support."
            />

            {/* Desktop: Cancel and Save sit inside the card. */}
            {!isPhone && (
              <div className="flex justify-end gap-3">
                <button type="button" onClick={handleCancel} className={buttonVariants.ghost}>
                  Cancel
                </button>
                {saveButton}
              </div>
            )}
          </div>
        </SectionCard>

        {/* Phone: red text link, then Save pinned to the bottom of the screen. */}
        {isPhone && (
          <>
            <div className="flex justify-center py-6">
              <button
                type="button"
                onClick={() => setDeleteOpen(true)}
                className="inline-flex items-center gap-1.5 text-[13px] font-bold text-tomato hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tomato"
              >
                <TrashIcon size={15} />
                Delete account
              </button>
            </div>
            <ActionBar>{saveButton}</ActionBar>
          </>
        )}
      </form>

      {/* Desktop: red-outlined card below the form. */}
      {!isPhone && (
        <section className="flex items-center gap-4 rounded-[20px] border border-tomato/40 bg-cream-light px-6 py-4">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-[16px] font-extrabold text-tomato">Delete account</h2>
            <p className="text-[13px] text-muted">
              Removes {DELETED_SUMMARY}. This can&apos;t be undone.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="inline-flex shrink-0 items-center gap-2 rounded-full border-[1.5px] border-tomato px-4 py-2.5 text-[14px] font-bold text-tomato transition-colors hover:bg-tomato/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-tomato"
          >
            <TrashIcon size={15} />
            Delete account
          </button>
        </section>
      )}

      {photoOpen && (
        <PhotoPicker
          hasPhoto={Boolean(user.photo)}
          onSave={savePhoto}
          onRemove={removePhoto}
          onFail={failPhoto}
          onClose={() => setPhotoOpen(false)}
        />
      )}

      {phoneOpen && (
        <ChangePhoneFlow
          currentPhone={user.phone}
          email={user.email}
          onClose={() => setPhoneOpen(false)}
          onDone={finishPhoneChange}
        />
      )}

      {deleteOpen && (
        <DeleteAccountDialog
          onKeep={() => setDeleteOpen(false)}
          onDelete={() => {
            setDeleteOpen(false);
            deleteAccount();
            showToast("Your account was deleted");
          }}
        />
      )}
    </div>
  );
};

export default ProfilePage;
