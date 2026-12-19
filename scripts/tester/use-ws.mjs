// Node's built-in WebSocket is closed by the Preview RPC. The `ws` package is not.
// This module must be imported before @polkadot/x-ws is loaded.
import ws from "ws";

globalThis.WebSocket = ws;
