import { useState } from "react";
import { CalendarDays, Clock3, MapPin, RotateCw } from "lucide-react";
import { QRCodeSVG } from "qrcode.react";
import {
  Button, Chip, EmptyState, LineRow, Message, PaperCard, Photo, PhotoCard, SeaStatus, Sheet, Skeleton,
} from "../ui";

const Part = ({ name, children }) => (
  <section className="grid gap-3"><h2>{name}</h2>{children}</section>
);
function Broken() {
  throw new Error("Kit: test of the error screen");
}
export default function Kit() {
  const [picked, pick] = useState("Beaches");
  const [sheet, setSheet] = useState(false);
  const [broken, setBroken] = useState(false);
  if (broken) return <Broken />;
  return (
    <>
      <h1>Design <em>kit</em></h1>
      <Message title="Examples only">Nothing on this page is real information.</Message>
      <Part name="Photo card">
        <PhotoCard photo={32} alt="" type="Attractions" title="Galle Lighthouse" facts={["Example price", "Example hours"]} />
      </Part>
      <Part name="Paper card">
        <PaperCard
          kicker="Example ticket"
          title="Example walk"
          stub={<>
            <QRCodeSVG value="EXAMPLE" size={88} marginSize={2} title="Example code" />
            <div><strong>Code goes here</strong><p className="small muted">Shown at the gate</p></div>
          </>}
        >
          <p className="muted">Day, time and number of people</p>
        </PaperCard>
      </Part>
      <Part name="Line row">
        <div>
          <LineRow icon={Clock3} title="Example time" value="16:25" />
          <LineRow icon={MapPin} title="Example place" note="Opens a page" onClick={() => {}} />
          <LineRow icon={CalendarDays} title="Example price" value="LKR 0,000" />
        </div>
      </Part>
      <Part name="Sea status">
        <SeaStatus place="Example beach" level="Green" reason="Example reason" />
        <SeaStatus place="Example beach" level="Amber" reason="Example reason" />
        <SeaStatus place="Example beach" level="Red" reason="Example reason" />
        <SeaStatus place="Example beach" reason="The last advice has ended" />
      </Part>
      <Part name="Buttons">
        <Button>Main button</Button>
        <Button busy="Sending">Main button</Button>
        <Button disabled>Not available</Button>
        <Button kind="quiet" onClick={() => setSheet(true)}>Open a sheet</Button>
        <Button kind="sos">SOS button</Button>
      </Part>
      <Part name="Chips">
        <div className="chips">
          {["Beaches", "Food", "Landmarks", "Hotels"].map((name) => (
            <Chip key={name} on={picked === name} onClick={() => pick(name)}>{name}</Chip>
          ))}
        </div>
      </Part>
      <Part name="Messages">
        <Message kind="offline" title="Offline. Updated 14:20">You see the last saved information.</Message>
        <Message kind="done" title="Saved">The server confirmed it.</Message>
        <Message kind="warn" title="This time is almost full" />
        <Message kind="error" title="Could not load" action={<Button kind="quiet" icon={RotateCw}>Try again</Button>}>
          Check the connection.
        </Message>
      </Part>
      <Part name="Loading">
        <Skeleton shape="card" />
        <Skeleton shape="row" count={2} />
      </Part>
      <Part name="Photo states">
        <div className="grid grid-cols-2 gap-3">
          <Photo id={49} alt="Unawatuna beach" />
          <Photo id={49} src="/missing.jpg" alt="" />
        </div>
      </Part>
      <Part name="Empty state">
        <EmptyState photo={91} alt="Galle Fort shoreline" title="Nothing here yet" action={<Button kind="quiet">One clear action</Button>}>
          Say what will be here and how to fill it.
        </EmptyState>
      </Part>
      <Part name="Typing and errors">
        <label className="grid gap-1 font-semibold">
          Example field
          <input className="field" placeholder="The bottom bar hides" />
        </label>
        <Button kind="quiet" onClick={() => setBroken(true)}>Show the error screen</Button>
      </Part>
      {sheet && (
        <Sheet title="Example sheet" close={() => setSheet(false)}>
          <p className="muted">Back closes this sheet first.</p>
          <Button onClick={() => setSheet(false)}>Main button</Button>
        </Sheet>
      )}
    </>
  );
}
