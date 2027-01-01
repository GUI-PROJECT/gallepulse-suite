import { Compass } from "lucide-react";
import { Button } from "../ui";
import { selectTab } from "../shell/nav";

export const explore = (
  <Button className="wide" icon={Compass} onClick={() => selectTab("explore")}>Go to Explore</Button>
);
