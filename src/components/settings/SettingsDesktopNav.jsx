import React from "react";
import { Link } from "../../lib/router";
import arrowLeftIcon from "../../assets/icons/settings/arrow-left.svg";

// Desktop Settings has no site nav, only a way back to the menu, as on a
// phone (PhoneTopBar). Sign out sits in the page header and the sections
// in the sidebar.
const SettingsDesktopNav = () => (
  <div className="flex items-center">
    <Link
      to="/menu"
      className="group inline-flex items-center gap-3 rounded-full pr-4 text-[15px] font-bold text-ink transition-colors hover:text-tomato"
    >
      <span
        aria-hidden="true"
        className="grid size-10 shrink-0 place-items-center rounded-full border-[1.5px] border-ink bg-cream-light transition-colors group-hover:bg-cream"
      >
        <img src={arrowLeftIcon} alt="" width="20" height="20" />
      </span>
      Back to menu
    </Link>
  </div>
);

export default SettingsDesktopNav;
