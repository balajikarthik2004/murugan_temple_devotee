import type { IncomingMessage, ServerResponse } from 'node:http'
export function createApiProxy(options?: {
  env?: NodeJS.ProcessEnv
  clientAddress?: (req: IncomingMessage) => string
}): (
  req: IncomingMessage,
  res: ServerResponse,
  next: () => void
) => Promise<void>
