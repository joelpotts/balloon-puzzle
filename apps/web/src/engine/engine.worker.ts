import { handleRequest } from './engineOps';
import type { EngineRequest } from './protocol';

// The worker's whole job: run each request and post the reply. The heavy engine calls live in
// `engineOps.ts`, which no main-thread code may import (see eslint.config.js).
self.onmessage = (event: MessageEvent<EngineRequest>) => {
  self.postMessage(handleRequest(event.data));
};
