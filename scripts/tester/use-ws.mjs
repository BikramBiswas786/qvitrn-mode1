// Node's built-in WebSocket is closed by the Preview RPC. The `ws` package is not.
// perMessageDeflate makes that same RPC close the socket with code 1000 before metadata loads.
// This module must be imported before @polkadot/x-ws is loaded.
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
