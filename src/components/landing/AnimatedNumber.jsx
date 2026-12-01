import React from "react";
import { useCountUp } from "./animations/hooks";

const AnimatedNumber = ({
  value,
  decimals = 0,
  suffix = "",
  duration = 1600,
  className = "",
}) => {
  const { ref, display } = useCountUp(value, duration);

  return (
    <span ref={ref} className={className}>
      {display.toFixed(decimals)}
      {suffix}
    </span>
  );
};

export default AnimatedNumber;
