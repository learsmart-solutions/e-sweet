// Christmas snow: when it shows.
import { useReducedMotion } from "framer-motion";

// 1 December to 6 January, by the visitor's own clock.
export const isSnowSeason = (now = new Date()) => {
  const month = now.getMonth();
  return month === 11 || (month === 0 && now.getDate() <= 6);
};

// In season, unless the visitor has asked their device for reduced motion.
export const useSnowFalling = () => {
  const reduceMotion = useReducedMotion();
  return isSnowSeason() && !reduceMotion;
};
