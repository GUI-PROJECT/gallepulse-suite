import { Camera, Moon, Palette, Server, Siren, Sun, SunMoon } from "lucide-react";
import photos from "../../../src/photos.json";
import chosen from "../photos/credits.json";
import { LineRow, Photo } from "../ui";
import { chooseTheme, useTheme } from "../theme";
import { open } from "../shell/nav";
import { notGalle } from "../data/gallery";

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
        <LineRow icon={Camera} title="Photo credits" note="Who took the photos" onClick={() => open("/credits")} />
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
export function Credits() {
  return (
    <>
      <h1>Photo <em>credits</em></h1>
      <section className="grid gap-2" aria-labelledby="chosen">
        <h2 id="chosen">Illustrative photos</h2>
        <p className="small muted">These stand in until the place sends its own photo.</p>
        <ul className="credits">
          {chosen.map((c) => (
            <li key={c.file}>
              <Photo id={c.file} ratio="1" quiet />
              <div>
                <strong>{c.name}</strong>
                {c.unconfirmed ? <p className="small">{c.unconfirmed}</p> : (
                  <>
                    <p className="small">“{c.title}” by {c.author}, {c.changes}</p>
                    <p className="small links"><Out href={c.source}>Source page</Out><Out href={c.licenceLink}>{c.licence}</Out></p>
                  </>
                )}
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section className="grid gap-2" aria-labelledby="galle">
        <h2 id="galle">Photos of Galle</h2>
        <div>
          {Object.entries(photos).filter(([id]) => !notGalle.has(+id)).map(([id, p]) => (
            <LineRow key={id} title={p.label} note={`${p.author} · ${p.lic} · resized`} href={p.src} />
          ))}
        </div>
      </section>
    </>
  );
}
