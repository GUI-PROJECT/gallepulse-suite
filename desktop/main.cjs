const {
  app,
  BrowserWindow,
  Menu,
  protocol,
  session,
  net,
  shell,
  dialog,
} = require("electron");
const path = require("node:path");
const { pathToFileURL } = require("node:url");
const cloud = "https://gallepulse-suite.appex-property-developers.workers.dev";
const local = "gallepulse://office";
const offlineRoot = app.isPackaged
  ? path.join(process.resourcesPath, "offline")
  : path.resolve(__dirname, "../.cloud");
protocol.registerSchemesAsPrivileged([
  {
    scheme: "gallepulse",
    privileges: {
      standard: true,
      secure: true,
      supportFetchAPI: true,
      stream: true,
      codeCache: true,
    },
  },
]);
app.enableSandbox();
app.setAppUserModelId("lk.gallepulse.council");
let office;
function allowed(url, base) {
  return (
    url.startsWith(base + "/") &&
    /^\/(admin|web)(\/|$)/.test(new URL(url).pathname)
  );
}
function openWindow(base, route = "/admin") {
  const staff = route === "/admin";
  const win = new BrowserWindow({
    width: staff ? 1480 : 1280,
    height: 920,
    minWidth: staff ? 820 : 360,
    minHeight: 560,
    title: "GallePulse Council",
    icon: path.join(__dirname, "icon.png"),
    backgroundColor: "#082d35",
    webPreferences: {
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
      webviewTag: false,
    },
  });
  if (staff) {
    office = win;
    win.on("closed", () => {
      if (office === win) app.quit();
    });
  }
  const wc = win.webContents;
  win.on("page-title-updated", (event, title) => {
    event.preventDefault();
    win.setTitle(
      title + (base === local ? " · Offline demo" : " · Shared catalogue"),
    );
  });
  const jump = (url) => {
    if (allowed(url, base) && new URL(url).pathname.startsWith("/web"))
      openWindow(base, url.slice(base.length));
    else if (url.startsWith("https://www.google.com/maps/"))
      shell.openExternal(url);
  };
  wc.setWindowOpenHandler(({ url }) => {
    jump(url);
    return { action: "deny" };
  });
  wc.on("will-navigate", (event, url) => {
    if (!allowed(url, base) || (staff && !url.startsWith(base + "/admin"))) {
      event.preventDefault();
      jump(url);
    }
  });
  wc.on("will-redirect", (event, url) => {
    if (!allowed(url, base)) event.preventDefault();
  });
  win.setMenu(
    Menu.buildFromTemplate([
      {
        label: "GallePulse",
        submenu: [
          {
            label: "Visitor website",
            accelerator: "Ctrl+Shift+W",
            click: () => openWindow(base, "/web"),
          },
          {
            label: base === local ? "Open hosted office" : "Open offline demo",
            click: () => switchMode(base),
          },
          { type: "separator" },
          { label: "Print", accelerator: "Ctrl+P", click: () => wc.print() },
          { role: "close" },
        ],
      },
      { role: "editMenu" },
      {
        label: "View",
        submenu: [
          { role: "reload" },
          { role: "resetZoom" },
          { role: "zoomIn" },
          { role: "zoomOut" },
          { role: "togglefullscreen" },
        ],
      },
    ]),
  );
  wc.on("did-fail-load", async (_, code, description, url, main) => {
    if (!main || code === -3 || win.isDestroyed()) return;
    const { response } = await dialog.showMessageBox(win, {
      type: "warning",
      message: "Could not load GallePulse",
      detail: description,
      buttons:
        base === cloud
          ? ["Retry", "Use separate offline demo", "Close"]
          : ["Retry", "Close"],
      cancelId: base === cloud ? 2 : 1,
    });
    if (win.isDestroyed()) return;
    if (response === 0) load();
    else if (response === 1 && base === cloud) switchMode(base, true);
    else win.close();
  });
  function load() {
    win.loadURL(base + route).catch(() => {});
  }
  load();
}
function switchMode(base, confirmed = false) {
  if (
    !confirmed &&
    dialog.showMessageBoxSync(office, {
      message: "Switch workspace?",
      detail:
        "All windows will close. Save any drafts first. Offline records stay on this PC and do not merge with the hosted demo.",
      buttons: ["Cancel", "Switch workspace"],
      defaultId: 0,
    }) !== 1
  )
    return;
  const old = BrowserWindow.getAllWindows();
  openWindow(base === cloud ? local : cloud);
  old.forEach((w) => w.destroy());
}
if (!app.requestSingleInstanceLock()) app.quit();
else {
  app.on("second-instance", () => {
    if (office) {
      office.restore();
      office.focus();
    }
  });
  app.whenReady().then(() => {
    session.defaultSession.setPermissionRequestHandler((_w, _p, cb) =>
      cb(false),
    );
    session.defaultSession.setPermissionCheckHandler(() => false);
    protocol.handle("gallepulse", (request) => {
      const url = new URL(request.url);
      if (url.host !== "office") return new Response(null, { status: 403 });
      const name = allowed(request.url, local)
        ? "index.html"
        : url.pathname.slice(1);
      if (!/^[a-zA-Z0-9._/-]+$/.test(name) || name.split("/").includes(".."))
        return new Response(null, { status: 404 });
      const filename = path.resolve(offlineRoot, name);
      if (!filename.startsWith(offlineRoot + path.sep))
        return new Response(null, { status: 403 });
      return net.fetch(pathToFileURL(filename).href, {
        headers: request.headers,
      });
    });
    openWindow(process.argv.includes("--offline-demo") ? local : cloud);
  });
}
