let ready;
/* The map and its data come with the app, but are read only when first needed.
   Gives { Map, ground }. */
export const loadMap = () =>
  (ready ??= Promise.all([import("./galle.json"), import("./paint"), import("./GalleMap")]).then(
    ([data, { prepare }, { default: Map }]) => ({ Map, ground: prepare(data.default) }),
    (error) => {
      ready = null;
      throw error;
    },
  ));
