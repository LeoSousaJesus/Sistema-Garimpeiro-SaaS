import { motion, useSpring, useTransform } from 'motion/react';
import { useEffect, useState } from 'react';

export function NumberTicker({ value, prefix = "", suffix = "", decimals = 0 }: { value: number, prefix?: string, suffix?: string, decimals?: number }) {
  const [hasAnimated, setHasAnimated] = useState(false);
  const animatedValue = useSpring(0, {
    stiffness: 40,
    damping: 18,
    mass: 1,
  });

  useEffect(() => {
    animatedValue.set(value);
    setHasAnimated(true);
  }, [value, animatedValue]);

  const displayValue = useTransform(animatedValue, (current) => {
    // Format numbers with thousands separators if it's large
    const formatted = current.toLocaleString('pt-BR', {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    });
    return prefix + formatted + suffix;
  });

  return <motion.span>{displayValue}</motion.span>;
}
