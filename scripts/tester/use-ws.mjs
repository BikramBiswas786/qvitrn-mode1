// Node's built-in WebSocket is what @polkadot/x-ws captures if it loads first.
// The Preview RPC closes that socket. Launch every wallet script with
// `node --import ./scripts/tester/use-ws.mjs` so this class is already global.
// perMessageDeflate also makes that RPC close with code 1000 before metadata loads.
import Ws from "ws";

class MidnightWebSocket extends Ws {
  constructor(url, protocols, options) {
    if (protocols && typeof protocols === "object" && !Array.isArray(protocols)) {
      options = protocols;
      protocols = undefined;
    }
    super(url, protocols, { ...(options ?? {}), perMessageDeflate: false });
  }
}

globalThis.WebSocket = MidnightWebSocket;
