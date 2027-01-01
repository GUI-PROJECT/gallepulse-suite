import { Camera, Moon, Palette, Server, Siren, Sun, SunMoon } from "lucide-react";
import { LineRow, Photo } from "../ui";
import { chooseTheme, useTheme } from "../theme";
import { open } from "../shell/nav";
import { shortDay } from "../data/when";
import { listingCredits, mapCredit, otherCredits, ownArtwork, shareAlike } from "../data/credits";

const choices = [["auto", "Auto", SunMoon], ["day", "Day", Sun], ["night", "Night", Moon]];
export function More() {
  const choice = useTheme((s) => s.choice);
  return (
    <>
      <h1>More</h1>
      <fieldset className="grid gap-2">
        <legend className="mb-2 font-semibold">Colours</legend>
        <div className="choice">
          {choices.map(([value, label, Icon]) => (
            <label key={value}>
              <input type="radio" name="theme" checked={choice === value} onChange={() => chooseTheme(value)} />
              <span><Icon size={18} aria-hidden="true" />{label}</span>
            </label>
          ))}
        </div>
        <p className="small muted">Auto is Day from 06:00 to 18:00 Galle time.</p>
      </fieldset>
      <div>
        <LineRow icon={Siren} title="Emergency calls" note="119 Police, 1990 Ambulance" onClick={() => open("/sos")} />
        <LineRow icon={Camera} title="Credits" note="Photos and map data" onClick={() => open("/credits")} />
        {__DEBUG__ && (
          <>
            <LineRow icon={Palette} title="Design kit" note="Development only" onClick={() => open("/dev/kit")} />
            <LineRow icon={Server} title="Server" note="Development only" onClick={() => open("/dev/server")} />
          </>
        )}
      </div>
    </>
  );
}
const Out = ({ href, children }) => <a href={href} target="_blank" rel="noopener noreferrer">{children}</a>;
const sentence = (c) => `“${c.title}” by ${c.author}. ${c.changes[0].toUpperCase()}${c.changes.slice(1)}.${shareAlike(c) ? ` Our version is also ${c.licence}.` : ""}`;
const List = ({ credits }) => (
  <ul className="credits">
    {credits.map((c) => (
      <li key={c.file}>
        <Photo id={+c.file || c.file} ratio="1" quiet />
        <div>
          <strong>{c.name}</strong>
          <p className="small">{sentence(c)}</p>
          <p className="small links"><Out href={c.source}>Source page</Out><Out href={c.licenceLink}>{c.licence}</Out></p>
        </div>
      </li>
    ))}
  </ul>
);
export function Credits() {
  return (
    <>
      <h1>Credits</h1>
      <section className="grid gap-2" aria-labelledby="galle">
        <h2 id="galle">Photos</h2>
        <List credits={otherCredits} />
      </section>
      <section className="grid gap-2" aria-labelledby="chosen">
        <h2 id="chosen">Illustrative photos</h2>
        <p className="small muted">These stand in until the place sends its own photo.</p>
        <List credits={listingCredits} />
      </section>
      <section className="grid gap-2" aria-labelledby="map">
        <h2 id="map">Map</h2>
        <p className="small">The map is made from OpenStreetMap data of {shortDay(mapCredit.date)} {mapCredit.date.slice(0, 4)}. We kept the coast, streets, water, parks and Fort buildings, and drew them in our colours. The data is under the Open Database License.</p>
        <p className="small links"><Out href={mapCredit.source}>{mapCredit.name}</Out><Out href={mapCredit.licenceLink}>{mapCredit.licence}</Out></p>
      </section>
      <section className="grid gap-2" aria-labelledby="own">
        <h2 id="own">Our artwork</h2>
        <div>{ownArtwork.map((a) => <LineRow key={a.name} title={a.name} note="Made for GallePulse" />)}</div>
      </section>
    </>
  );
}
