import {
  CheckCircle2,
  TriangleAlert,
  CircleHelp,
  ShieldAlert,
} from "lucide-react";
export function Risk({ text }) {
  const Icon =
    text === "Unknown"
      ? CircleHelp
      : text.includes("High risk")
        ? ShieldAlert
        : text.includes("Take care") || text.includes("High tide")
          ? TriangleAlert
          : CheckCircle2;
  return (
    <>
      <Icon size={16} aria-hidden /> {text}
    </>
  );
}
