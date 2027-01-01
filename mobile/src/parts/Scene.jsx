import { useEffect, useRef } from "react";
import { Search } from "lucide-react";
import { Photo } from "../ui";
import { photoLabel } from "../data/photos";
import { greeting } from "../data/when";
import { useTheme } from "../theme";
import { openSearch } from "../data/search";

export const scenePhotos = [32, "evening", 90];
/* The top photo. It is sticky with a negative top, so it shrinks into a strip
   with the brand, SOS and search while nothing below it jumps. */
export default function Scene({ children }) {
  const scene = useRef(null);
  const night = useTheme((s) => s.theme === "night");
  useEffect(() => {
    const box = scene.current;
    const main = box.closest("main");
    let room = 1;
    const follow = () => {
      const gone = Math.min(1, main.scrollTop / room);
      box.style.setProperty("--gone", gone.toFixed(3));
      box.style.setProperty("--moved", Math.round(gone * room) + "px");
      box.dataset.small = gone === 1;
    };
    const measure = () => {
      const bar = document.querySelector(".top").offsetHeight;
      room = Math.max(1, box.offsetHeight - bar - box.querySelector(".scene-search").offsetHeight - 12);
      box.style.top = -room + "px";
      box.style.setProperty("--words", box.offsetHeight - box.querySelector(".scene-words").offsetTop + "px");
      follow();
    };
    const size = new ResizeObserver(measure);
    size.observe(box);
    measure();
    main.addEventListener("scroll", follow, { passive: true });
    return () => {
      size.disconnect();
      main.removeEventListener("scroll", follow);
    };
  }, []);
  return (
    <section ref={scene} className="scene">
      <div className="scene-photos">
        <Photo id={32} alt={night ? "" : "Galle Lighthouse above the fort walls"} ratio="auto" focus="88% 50%" eager quiet />
        <Photo id="evening" className={"late" + (night ? " on" : "")} alt={night ? photoLabel("evening") : ""} ratio="auto" eager quiet />
      </div>
      <div className="scene-words">
        <h1>Good <em>{greeting()}</em></h1>
        <p>Galle is waiting for you.</p>
      </div>
      <button type="button" className="scene-search" onClick={() => openSearch()}>
        <Search size={20} aria-hidden="true" /> Search Galle
      </button>
      {children}
    </section>
  );
}
