import { useEffect, useState } from "react";

const QUOTES = [
  "Every log is a step forward.",
  "Consistency beats intensity.",
  "Log it or lose it.",
  "Small wins compound.",
  "Discipline > motivation.",
];

const ROTATE_MS = 5000;

export default function RotatingQuote() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => setIndex((i) => (i + 1) % QUOTES.length), ROTATE_MS);
    return () => clearInterval(interval);
  }, []);

  return <p className="text-sm italic text-muted">{QUOTES[index]}</p>;
}
