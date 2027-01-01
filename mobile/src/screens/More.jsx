import { Camera, Moon, Palette, Server, Siren, Sun, SunMoon } from "lucide-react";
import photos from "../../../src/photos.json";
import { LineRow } from "../ui";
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
export function Credits() {
  return (
    <>
      <h1>Photo <em>credits</em></h1>
      <div>
        {Object.entries(photos).filter(([id]) => !notGalle.has(+id)).map(([id, p]) => (
          <LineRow key={id} title={p.label} note={`${p.author} · ${p.lic}`} href={p.src} />
        ))}
      </div>
    </>
  );
}
