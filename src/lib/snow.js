// Christmas snow: when it shows, and the visitor's on/off choice.
import { useSyncExternalStore } from "react";
import { useReducedMotion } from "framer-motion";

// 1 December to 6 January, by the visitor's own clock.
export const isSnowSeason = (now = new Date()) => {
  const month = now.getMonth();
  return month === 11 || (month === 0 && now.getDate() <= 6);
};

// The snowflake button in the nav turns it off. The choice is kept on this
// device, so the snow stays off on every page and on the next visit.
const STORAGE_KEY = "esweet:snow";
const listeners = new Set();

const readEnabled = () => {
  try {
    return window.localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
};

let enabled = typeof window === "undefined" ? true : readEnabled();

export const setSnowEnabled = (value) => {
  enabled = value;
  try {
    if (value) window.localStorage.removeItem(STORAGE_KEY);
    else window.localStorage.setItem(STORAGE_KEY, "off");
  } catch {
    // Storage blocked: the choice lasts until the page is reloaded.
  }
  listeners.forEach((listener) => listener());
};

const subscribe = (listener) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

const getEnabled = () => enabled;
const getServerEnabled = () => true;

// `available`: it's the season and the visitor hasn't asked for reduced
// motion, so the button shows. `falling`: the snow itself shows too.
export const useSnow = () => {
  const reduceMotion = useReducedMotion();
  const on = useSyncExternalStore(subscribe, getEnabled, getServerEnabled);
  const available = isSnowSeason() && !reduceMotion;
  return { available, falling: available && on, on };
};
