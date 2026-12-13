// "Connect wallet" screen, phase 2 (detection only). It adds its own nav button and section after
// "Get a wallet". It reads the metadata wallets inject on window.midnight and asks the local proof
// server for its version. It never calls connect() and has no input fields.
import { detectWallets, checkProofServer, PROOF_SERVER_VERSION } from "./wallet.js";

const DOCKER = "docker run -d --name proof-server -p 127.0.0.1:6300:6300 midnightntwrk/proof-server:" + PROOF_SERVER_VERSION;

const el = (tag, props = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === "class") n.className = v;
    else if (k.startsWith("data-") || k.startsWith("aria-")) n.setAttribute(k, v);
    else if (k === "text") n.textContent = v;
    else n[k] = v;
  }
  for (const kid of kids) n.append(kid);
  return n;
};

const nav = document.getElementById("nav");
const walletBtn = nav?.querySelector('[data-view="wallet"]');
const walletView = document.getElementById("v-wallet");
if (nav && walletBtn && walletView) {
  const btn = el("button", { text: "Connect wallet" });
  btn.dataset.view = "connect";
  walletBtn.after(btn);

  const walletBox = el("div", { id: "walletState", "aria-live": "polite" });
  const proofBox = el("div", { id: "proofState", "aria-live": "polite" });
  const dockerBox = el("div", { id: "dockerHelp" });
  dockerBox.hidden = true;
  dockerBox.append(
    el("p", { class: "small", text: "To start a proof server on your own computer (Docker needed). It stays on 127.0.0.1, because it sees the values it proves:" }),
    (() => {
      const wrap = el("div", { class: "code" });
      wrap.append(el("button", { class: "copy", type: "button", text: "Copy", "aria-label": "Copy code" }), el("pre", {}, el("code", { text: DOCKER })));
      return wrap;
    })(),
  );

  const section = el("section", { id: "v-connect", class: "view hidden" });
  const article = el("article", { class: "prose" });
  section.append(article);
  article.append(
    el("h2", { text: "Connect wallet" }),
    el("p", { text: "This screen checks what is ready in your browser and on your computer. It reads each wallet's name, icon and version." }),
    el("p", { class: "trust-inline" }, el("strong", { text: "This app never asks for your recovery phrase or keys. Your wallet keeps them." })),
    el("h3", { text: "1. Your wallet" }),
    walletBox,
    el("h3", { text: "2. Your local proof server" }),
    el("p", { class: "small", text: "Proofs are built on your own computer, so secrets stay with you. This page looks for the proof server on 127.0.0.1:6300." }),
    proofBox,
    dockerBox,
  );
  walletView.after(section);

  const link = (text, view) => {
    const a = el("a", { href: "#/" + view, text });
    a.dataset.viewLink = view;
    return a;
  };

  function renderWallets() {
    const res = detectWallets(window);
    walletBox.replaceChildren();
    if (res.state === "none") {
      const again = el("button", { type: "button", class: "btn btn--secondary", text: "I've installed it" });
      again.addEventListener("click", renderWallets);
      const install = el("a", { class: "btn btn--primary", href: "https://www.lace.io/", target: "_blank", rel: "noopener noreferrer", text: "Install Lace" });
      walletBox.append(
        el("p", {}, el("strong", { text: "Lace not found in this browser." })),
        el("p", { class: "small" }, "Install Lace, then press I've installed it. Need help? ", link("Get a Lace wallet on Preview", "wallet"), "."),
        el("div", { class: "btn-row" }, install, again),
      );
    } else if (res.state === "unsupported") {
      const again = el("button", { type: "button", class: "btn btn--secondary", text: "Check again" });
      again.addEventListener("click", renderWallets);
      const name = res.wallets[0]?.name || "Lace";
      walletBox.append(
        el("p", {}, el("strong", { text: name + " was found." })),
        el("p", { class: "small", text: "This guide works with connector version 4. Update " + name + ", then press Check again." }),
        ...res.wallets.map((w) => el("p", { class: "small", text: w.name + " · version " + (w.apiVersion || "unknown") })),
        again,
      );
    } else {
      const w = res.wallet;
      const connect = el("button", { type: "button", class: "btn btn--primary", text: "Connect", "aria-disabled": "true" });
      connect.addEventListener("click", (e) => e.preventDefault());
      const head = el("p", {});
      if (w.icon) head.append(el("img", { src: w.icon, alt: "", width: 24, height: 24 }), " ");
      head.append(el("strong", { text: (w.name || "Wallet") + " found. Connect it." }), " · connector version " + w.apiVersion);
      walletBox.append(
        head,
        el("p", { class: "small", text: "Connecting shares your wallet's public address with this page. It can't move funds without your approval in " + (w.name || "your wallet") + "." }),
        connect,
        el("p", { class: "small", text: "Connecting opens in the next step." }),
      );
    }
  }

  const CHIP_ICON = {
    running: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    starting: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
    notfound: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 8v5M12 16.5h.01"/></svg>',
  };
  const chip = (kind, text) => {
    const c = el("span", { class: "chip chip--" + kind, role: "status" });
    c.insertAdjacentHTML("afterbegin", CHIP_ICON[kind]);
    c.append(el("span", { class: "chip__text", text }));
    return el("p", {}, c);
  };

  async function renderProof() {
    proofBox.replaceChildren(chip("starting", "Proof server: checking"));
    const res = await checkProofServer((u, o) => fetch(u, o));
    proofBox.replaceChildren();
    const again = el("button", { type: "button", class: "btn btn--secondary", text: "Check again" });
    again.addEventListener("click", renderProof);
    if (res.state === "running") {
      proofBox.append(
        chip("running", "Proof server: running"),
        el("p", { class: "small", text: res.version ? "Version " + res.version + (res.expected ? "." : ". This guide is tested with " + PROOF_SERVER_VERSION + ".") : "It answered." }),
        again,
      );
      dockerBox.hidden = true;
    } else {
      proofBox.append(
        chip("notfound", "Proof server: not found yet"),
        el("p", { class: "small", text: "It's a one-time helper on your computer. Press Check again once it's running. With Advanced on, the command to start it appears below." }),
        el("details", {},
          el("summary", { text: "Started one and still see this?" }),
          el("p", { class: "small", text: "Your browser may be keeping this page away from your own computer, and it can't tell this page which reason applies:" }),
          el("ul", {},
            el("li", { class: "small", text: "Local-network permission: recent browser versions ask before a website may reach 127.0.0.1. Allow it for this site, then check again." }),
            el("li", { class: "small", text: "CORS: the proof server has to say that this website may read its answer. If it doesn't, the browser hides the answer." }),
            el("li", { class: "small", text: "Mixed content: this page is on https and the proof server speaks plain http. Browsers allow that for 127.0.0.1 but not for other addresses." }),
            el("li", { class: "small", text: "Not started yet, or a different port: check that nothing else uses port 6300." }),
          ),
          el("p", { class: "small", text: "The guide's sender (step II.4) runs in a terminal and doesn't need this page to see the proof server." }),
        ),
        again,
      );
      syncAdvanced();
    }
  }

  const adv = document.getElementById("advanced");
  function syncAdvanced() {
    dockerBox.hidden = !(adv && adv.checked) || proofBox.textContent.includes("Proof server: running");
  }
  adv?.addEventListener("change", syncAdvanced);

  btn.addEventListener("click", () => { renderWallets(); renderProof(); });
  renderWallets();
  if (location.hash === "#/connect") renderProof();
}
