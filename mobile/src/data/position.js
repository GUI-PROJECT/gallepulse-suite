// Finds the phone's position. The plugin is passed in, so tests can use a fake one.
// Nothing here is saved, logged or sent.

/* Wi-Fi and mobile masts first, because they work indoors. GPS only if that fails. */
export const quick = { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000, enableLocationFallback: true };
export const exact = { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000, enableLocationFallback: true };
export const slowAfter = 10000;
export const limit = 30000;

// Android codes from the plugin, and the browser's own numbers.
const tryAgain = new Set(["OS-PLUG-GLOC-0010", "OS-PLUG-GLOC-0002", 2, 3]);
const problems = {
  "OS-PLUG-GLOC-0003": "denied",
  1: "denied",
  "OS-PLUG-GLOC-0007": "disabled",
  "OS-PLUG-GLOC-0009": "declined",
  "OS-PLUG-GLOC-0017": "offline",
};
/* denied, disabled, declined, offline, cancelled or failed */
export const problemOf = (error) => (error?.code === "cancelled" ? "cancelled" : problems[error?.code] ?? "failed");

const failure = (code) => Object.assign(new Error(code), { code });
const toPosition = ({ coords, timestamp }) => ({
  coords: [coords.latitude, coords.longitude],
  accuracy: coords.accuracy ?? Infinity, // unknown is never treated as exact
  at: timestamp || Date.now(),
});

function search(plugin, native, tries, onSlow) {
  let over = false;
  let stop;
  const timers = [];
  const stopped = new Promise((_, reject) => {
    stop = (code) => {
      over = true;
      reject(failure(code));
    };
  });
  const work = async () => {
    let plan = tries;
    if (native()) {
      // The visitor may read this question slowly, so no timer runs yet.
      const answer = await plugin.requestPermissions();
      if (answer.location !== "granted") {
        if (answer.coarseLocation !== "granted") throw failure("OS-PLUG-GLOC-0003");
        // Android ignores high accuracy now, and asking for it would open the question again.
        plan = [{ ...tries[0], enableHighAccuracy: false }];
      }
    }
    if (over) return;
    timers.push(setTimeout(() => stop("limit"), limit), setTimeout(() => onSlow?.(), slowAfter));
    for (const [i, options] of plan.entries()) {
      try {
        return toPosition(await plugin.getCurrentPosition(options));
      } catch (error) {
        if (over || i === plan.length - 1 || !tryAgain.has(error?.code)) throw error;
      }
    }
  };
  const result = Promise.race([work(), stopped]).finally(() => {
    over = true;
    timers.forEach(clearTimeout);
  });
  return { result, cancel: () => stop("cancelled") };
}

/* Returns `find(tries, onSlow)`, which gives { result, cancel }. Callers that want
   the same tries at the same time share one search.
   SOS must never use a 5-minute-old position. It must pass its own tries, such as
   [{ ...exact, maximumAge: 0 }], and never the default ones. */
export function finder(plugin, native) {
  const running = new Map();
  return (tries = [quick, exact], onSlow) => {
    const key = JSON.stringify(tries);
    if (running.has(key)) return running.get(key);
    const found = search(plugin, native, tries, onSlow);
    const done = () => running.get(key) === entry && running.delete(key);
    const entry = {
      result: found.result.finally(done),
      cancel() {
        done(); // a new tap starts a new search at once
        found.cancel();
      },
    };
    running.set(key, entry);
    return entry;
  };
}
