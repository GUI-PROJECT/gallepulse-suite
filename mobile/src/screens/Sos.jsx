import { Phone } from "lucide-react";
import { Button, Message } from "../ui";
import { useThemeHold } from "../theme";

export default function Sos() {
  useThemeHold();
  return (
    <>
      <h1>Need help <em>now?</em></h1>
      <p>Call, then say where you are and what happened.</p>
      <Message title="Alerts to the GallePulse desk are not ready in this version." />
      <div className="calls grid gap-3">
        <Button kind="sos" className="wide call" icon={Phone} href="tel:119">Call <b>119</b> Police</Button>
        <Button kind="sos" className="wide call" icon={Phone} href="tel:1990">Call <b>1990</b> Ambulance</Button>
      </div>
    </>
  );
}
