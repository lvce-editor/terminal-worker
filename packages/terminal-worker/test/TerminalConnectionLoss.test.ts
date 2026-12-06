import type { Rpc } from '@lvce-editor/rpc'
import { beforeEach, expect, jest, test } from '@jest/globals'

const createRpc = jest.fn<() => Promise<Rpc>>()
const rpcs: Rpc[] = []
const sockets: EventTarget[] = []

const rendererInvoke = jest.fn<(...args: unknown[]) => Promise<unknown>>(async (...args: unknown[]) => {
  if (args[0] === 'WebSocketCapability.create') {
    return { protocols: [], url: 'wss://example.test/terminal' }
  }
  return undefined
})

jest.unstable_mockModule('@lvce-editor/rpc', () => ({
  WebSocketRpcParent: { create: createRpc },
  WebSocketRpcParent2: { create: createRpc },
}))
jest.unstable_mockModule('@lvce-editor/rpc-registry', () => ({ RendererWorker: { invoke: rendererInvoke } }))
jest.unstable_mockModule('../src/parts/Platform/Platform.ts', () => ({ platform: 'Remote' }))
jest.unstable_mockModule('../src/parts/IpcParentWithElectron/IpcParentWithElectron.ts', () => ({ createElectronRpc: createRpc }))

const Terminal = await import('../src/parts/Terminal/Terminal.ts')
const TerminalProcess = await import('../src/parts/TerminalProcess/TerminalProcess.ts')

class TestSocket extends EventTarget {
  constructor() {
    super()
    sockets.push(this)
  }
}

const makeRpc = (overrides: Partial<Rpc> = {}): Rpc => ({
  dispose: jest.fn(async () => {}),
  invoke: jest.fn(async () => {}),
  invokeAndTransfer: jest.fn(async () => {}),
  send: jest.fn(),
  ...overrides,
})

// Drains the promise chains of launching and closing without real timers.
const flush = async (): Promise<void> => {
  for (let index = 0; index < 20; index++) {
    await Promise.resolve()
  }
}

const connectionLostWrites = (id: number): string[] => {
  return rendererInvoke.mock.calls
    .filter((call) => call[0] === 'Viewlet.send' && call[1] === id && call[2] === 'handleData')
    .map((call) => new TextDecoder().decode(call[3] as Uint8Array))
    .filter((text) => text.includes('connection lost'))
}

beforeEach(() => {
  jest.restoreAllMocks()
  jest.clearAllMocks()
  rpcs.length = 0
  sockets.length = 0
  TerminalProcess.resetWorkspaceConnection()
  jest.spyOn(globalThis, 'WebSocket').mockImplementation(() => new TestSocket() as unknown as WebSocket)
  createRpc.mockImplementation(async () => {
    const rpc = makeRpc()
    rpcs.push(rpc)
    return rpc
  })
})

test('an unexpected close shows the error in every attached terminal and stops input', async () => {
  await Terminal.create(501, '/work', 'bash', [])
  await Terminal.create(502, '/work', 'bash', [])
  expect(createRpc).toHaveBeenCalledTimes(1)

  sockets[0].dispatchEvent(new Event('close'))
  await flush()

  expect(connectionLostWrites(501)).toHaveLength(1)
  expect(connectionLostWrites(502)).toHaveLength(1)
  await Terminal.write(501, 'ls\r')
  await Terminal.resize(501, 80, 24)
  expect(rpcs[0].send).not.toHaveBeenCalled()
  await expect(Terminal.dispose(501)).resolves.toBeUndefined()
  expect(rpcs[0].invoke).not.toHaveBeenCalledWith('Terminal.dispose', 501)
})

test('a terminal created after the loss launches a new terminal process', async () => {
  await Terminal.create(503, '/work', 'bash', [])
  sockets[0].dispatchEvent(new Event('close'))
  await flush()

  await Terminal.create(504, '/work', 'bash', [])
  expect(createRpc).toHaveBeenCalledTimes(2)
  expect(rpcs[1].invoke).toHaveBeenCalledWith('Terminal.create', 504, '/work', 'bash', [])
  expect(connectionLostWrites(504)).toHaveLength(0)
})

test('an intentional dispose stays silent even when the transport reports close during teardown', async () => {
  createRpc.mockImplementationOnce(async () => {
    const rpc = makeRpc({
      dispose: jest.fn(async () => {
        sockets[0].dispatchEvent(new Event('close'))
      }),
    })
    rpcs.push(rpc)
    return rpc
  })
  await Terminal.create(505, '/work', 'bash', [])
  await Terminal.dispose(505)
  await flush()

  expect(connectionLostWrites(505)).toHaveLength(0)
  expect(rpcs[0].invoke).toHaveBeenCalledWith('Terminal.dispose', 505)
})

test('a create still waiting on the lost process rejects instead of hanging', async () => {
  createRpc.mockImplementationOnce(async () => {
    const rpc = makeRpc({ invoke: jest.fn(() => new Promise(() => {})) })
    rpcs.push(rpc)
    return rpc
  })
  const creation = Terminal.create(506, '/work', 'bash', [])
  await flush()
  sockets[0].dispatchEvent(new Event('close'))

  await expect(creation).rejects.toThrow('Terminal connection lost')
  expect(connectionLostWrites(506)).toHaveLength(1)
})
