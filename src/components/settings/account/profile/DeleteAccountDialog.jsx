import React, { useId, useRef } from "react";
import SettingsOverlay from "../../kit/SettingsOverlay";
import { buttonVariants } from "../../settingsStyles";
import { CloseIcon, TrashIcon } from "../../kit/icons";
import { DELETED_WITH_ACCOUNT } from "./deletedWithAccount";

/**
 * "Delete your account?" confirm. Bottom sheet on phones, centred dialog on
 * desktop. Focus starts on "Keep my account" so a stray Enter is safe.
 */
const DeleteAccountDialog = ({ onKeep, onDelete }) => {
  const titleId = useId();
  const noteId = useId();
  const keepRef = useRef(null);

  return (
    <SettingsOverlay
      open
      onClose={onKeep}
      role="alertdialog"
      phoneVariant="sheet"
      size="sm"
      labelledBy={titleId}
      describedBy={noteId}
      initialFocusRef={keepRef}
      footer={
        <div className="flex flex-col gap-3 lg:flex-row-reverse lg:gap-2.5">
          <button
            type="button"
            onClick={onDelete}
            className={`${buttonVariants.red} w-full lg:flex-1`}
          >
            Delete my account
          </button>
          <button
            ref={keepRef}
            type="button"
            onClick={onKeep}
            className={`${buttonVariants.ghost} w-full lg:flex-1`}
          >
            Keep my account
          </button>
        </div>
      }
    >
      <div className="flex flex-col items-center gap-3 pt-3 text-center lg:pt-0">
        <span className="grid size-[52px] place-items-center rounded-full bg-tomato text-cream-light">
          <TrashIcon size={24} />
        </span>
        <h2
          id={titleId}
          className="font-display text-[22px] font-extrabold tracking-[-0.02em] text-ink lg:text-[24px]"
        >
          Delete your account?
        </h2>

        <div className="w-full rounded-[14px] bg-cream p-3.5 text-left">
          <p className="mb-2 text-[13px] font-bold text-ink">You will lose:</p>
          <ul className="flex flex-col gap-1.5">
            {DELETED_WITH_ACCOUNT.map((line) => (
              <li key={line} className="flex items-center gap-2 text-[13px] text-ink">
                <CloseIcon size={13} className="text-tomato" />
                {line}
              </li>
            ))}
          </ul>
        </div>

        <p id={noteId} className="text-[12px] leading-[1.5] text-muted">
          This can&apos;t be undone. An order that is on its way will still be delivered.
        </p>
      </div>
    </SettingsOverlay>
  );
};

export default DeleteAccountDialog;
