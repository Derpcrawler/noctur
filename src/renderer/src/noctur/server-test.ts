import { mihomoProxyDelay } from '@renderer/utils/ipc'

// Noctur: tests each server of a group by itself, as the Proxy Groups page and Home's group menus do,
// with at most `concurrency` requests to the core at a time (the delay test concurrency setting).
// Each server's own request ends with its result or an error; `onSettled` hears it right away, so a
// row can show its value while slower servers are still being tested. A server that comes from a
// provider is tested through that provider.

type Server = ControllerProxiesDetail | ControllerGroupDetail

export function providerName(proxy: Server): string | undefined {
  return 'provider-name' in proxy ? proxy['provider-name'] : undefined
}

export const DEFAULT_CONCURRENCY = 50

export async function testEach(
  servers: Server[],
  url: string | undefined,
  concurrency: number | undefined,
  onSettled: (server: Server, delay: number | undefined, failed: boolean) => void,
  onStart?: (server: Server) => void
): Promise<void> {
  const width = Math.max(1, Math.floor(concurrency || DEFAULT_CONCURRENCY))
  let next = 0
  const worker = async (): Promise<void> => {
    while (next < servers.length) {
      const server = servers[next++]
      onStart?.(server)
      let delay: number | undefined
      let failed = false
      try {
        delay = (await mihomoProxyDelay(server.name, url, providerName(server)))?.delay
      } catch {
        failed = true
      }
      onSettled(server, delay, failed)
    }
  }
  await Promise.all(Array.from({ length: Math.min(width, servers.length) }, worker))
}
