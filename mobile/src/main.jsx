import "./style.css";
import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { startTheme } from "./theme";
import { startNav } from "./shell/nav";
import { startKeyboard } from "./shell/keyboard";
import ErrorBoundary from "./shell/ErrorBoundary";
import Shell from "./shell/Shell";
import { Skeleton } from "./ui";
import { Events, Explore, MapTab, Trip } from "./screens/Tabs";
import { Credits, More } from "./screens/More";
import Sos from "./screens/Sos";

const screens = {
  "/": Explore,
  "/map": MapTab,
  "/events": Events,
  "/trip": Trip,
  "/more": More,
  "/credits": Credits,
  "/sos": Sos,
};
// Removed from release builds together with everything it imports.
if (import.meta.env.DEV) {
  const Kit = lazy(() => import("./dev/Kit"));
  screens["/dev/kit"] = () => <Suspense fallback={<Skeleton shape="card" />}><Kit /></Suspense>;
}
startTheme();
startNav();
startKeyboard();
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ErrorBoundary whole><Shell screens={screens} /></ErrorBoundary>
  </StrictMode>,
);
