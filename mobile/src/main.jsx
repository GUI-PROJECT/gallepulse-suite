import "./style.css";
import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { startTheme } from "./theme";
import { startNav } from "./shell/nav";
import { startKeyboard } from "./shell/keyboard";
import { startData } from "./data/live";
import { hideSplash } from "./shell/splash";
import ErrorBoundary from "./shell/ErrorBoundary";
import Shell from "./shell/Shell";
import { Skeleton } from "./ui";
import Explore from "./screens/Explore";
import Trip from "./screens/Trip";
import Ticket from "./screens/Ticket";
import BookingHost from "./parts/Booking";
import Events from "./screens/Events";
import MapTab from "./screens/Map";
import { Credits, More } from "./screens/More";
import Sos from "./screens/Sos";
import Place from "./screens/Place";
import Search from "./screens/Search";

const screens = {
  "/": Explore,
  "/map": MapTab,
  "/events": Events,
  "/trip": Trip,
  "/ticket": Ticket,
  "/more": More,
  "/credits": Credits,
  "/sos": Sos,
  "/place": Place,
  "/search": Search,
};
// Removed from release builds together with everything it imports.
if (__DEBUG__) {
  const page = (load) => {
    const Page = lazy(load);
    return () => <Suspense fallback={<Skeleton shape="card" />}><Page /></Suspense>;
  };
  screens["/dev/kit"] = page(() => import("./dev/Kit"));
  screens["/dev/server"] = page(() => import("./dev/Server"));
}
startTheme();
startNav();
startKeyboard();
startData();
hideSplash();
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <ErrorBoundary whole><Shell screens={screens}><BookingHost /></Shell></ErrorBoundary>
  </StrictMode>,
);
