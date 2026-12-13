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
    el("p", { text: "This screen checks what is available in your browser and on your computer. It reads only each wallet's name, icon and version, and it connects to nothing yet." }),
    el("p", { class: "trust-inline" }, el("strong", { text: "This app never asks for a seed phrase, secret or key." })),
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
      const again = el("button", { type: "button", text: "Check again" });
      again.addEventListener("click", renderWallets);
      walletBox.append(
        el("p", {}, el("strong", { text: "No wallet found in this browser yet." })),
        el("p", { class: "small" }, "A wallet extension adds itself to the page when the browser loads it. Need one? ", link("Get a Lace wallet on Preview", "wallet"), ". Installed one already? Reload this page, then check again."),
        again,
      );
    } else if (res.state === "unsupported") {
      const again = el("button", { type: "button", text: "Check again" });
      again.addEventListener("click", renderWallets);
      walletBox.append(
        el("p", {}, el("strong", { text: "A wallet was found, and its connector version isn't supported here yet." })),
        el("p", { class: "small", text: "This guide works with wallet connector version 4. Updating the wallet extension to its latest version usually fixes this." }),
        ...res.wallets.map((w) => el("p", { class: "small", text: w.name + " · version " + (w.apiVersion || "unknown") })),
        again,
      );
    } else {
      const w = res.wallet;
      const connect = el("button", { type: "button", text: "Connect", "aria-disabled": "true" });
      connect.style.opacity = "0.6";
      connect.style.cursor = "not-allowed";
      connect.addEventListener("click", (e) => e.preventDefault());
      const head = el("p", {});
      if (w.icon) head.append(el("img", { src: w.icon, alt: "", width: 24, height: 24 }), " ");
      head.append(el("strong", { text: w.name || "Wallet" }), " · connector version " + w.apiVersion);
      walletBox.append(
        el("p", {}, el("span", { class: "badge ok", text: "Wallet found" })),
        head,
        connect,
        el("p", { class: "small", text: "Connecting opens in the next step." }),
      );
    }
  }

  async function renderProof() {
    proofBox.replaceChildren(el("p", { class: "small", text: "Checking for a proof server on 127.0.0.1:6300…" }));
    const res = await checkProofServer((u, o) => fetch(u, o));
    proofBox.replaceChildren();
    const again = el("button", { type: "button", text: "Check again" });
    again.addEventListener("click", renderProof);
    if (res.state === "running") {
      proofBox.append(
        el("p", {}, el("span", { class: "badge ok", text: "Proof server running" })),
        el("p", { class: "small", text: res.version ? "Version " + res.version + (res.expected ? "." : ". This guide is tested with " + PROOF_SERVER_VERSION + ".") : "It answered." }),
        again,
      );
      dockerBox.hidden = true;
    } else {
      proofBox.append(
        el("p", {}, el("strong", { text: "No proof server found on this computer yet." })),
        el("p", { class: "small", text: "That is normal until you start one. With Advanced on, the command to start it appears below." }),
        el("details", {},
          el("summary", { text: "Started one and still see this?" }),
          el("p", { class: "small", text: "Your browser may be keeping this page away from your own computer, and it can't tell this page which reason applies:" }),
          el("ul", {},
            el("li", { class: "small", text: "Local-network permission: recent Chrome asks before a website may reach 127.0.0.1. Allow it for this site, then check again." }),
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
    dockerBox.hidden = !(adv && adv.checked) || proofBox.textContent.includes("Proof server running");
  }
  adv?.addEventListener("change", syncAdvanced);

  btn.addEventListener("click", () => { renderWallets(); renderProof(); });
  renderWallets();
  if (location.hash === "#/connect") renderProof();
}
