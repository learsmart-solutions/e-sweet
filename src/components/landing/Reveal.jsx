import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { reveal, scrollIn } from "./animations/presets";

const Reveal = ({
  children,
  className = "",
  delay = 0,
  y = 28,
  once = true,
  amount = 0.25,
}) => {
  const reduceMotion = useReducedMotion();

  return (
    <motion.div
      className={className}
      {...scrollIn(reduceMotion, reveal({ y, delay, once, amount }))}
    >
      {children}
    </motion.div>
  );
};

export default Reveal;
