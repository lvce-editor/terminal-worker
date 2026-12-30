import { beforeEach, expect, jest, test } from '@jest/globals'

const rendererInvoke = jest.fn()
const terminalProcessInvoke = jest.fn()
const terminalProcessListen = jest.fn()
const terminalProcessSend = jest.fn()

jest.unstable_mockModule('@lvce-editor/rpc-registry', () => {
  return {
    RendererWorker: {
      invoke: rendererInvoke,
    },
  }
})

jest.unstable_mockModule('../src/parts/TerminalProcess/TerminalProcess.ts', () => {
  return {
    acquire: () => {
      terminalProcessListen()
      return {
        onClose: () => {},
        ready: Promise.resolve({ invoke: terminalProcessInvoke, send: terminalProcessSend }),
        release: async () => {},
      }
    },
    invoke: terminalProcessInvoke,
    listen: terminalProcessListen,
    send: terminalProcessSend,
  }
})

const Terminal = await import('../src/parts/Terminal/Terminal.ts')

const getText = (data: Uint8Array): string => {
  return new TextDecoder().decode(data)
}

beforeEach(() => {
  rendererInvoke.mockClear()
  terminalProcessInvoke.mockClear()
  terminalProcessListen.mockClear()
  terminalProcessSend.mockClear()
})

test('create - real backend by default', async () => {
  await Terminal.create(100, '/test', 'bash', [])
  expect(terminalProcessListen).toHaveBeenCalledTimes(1)
  expect(terminalProcessInvoke).toHaveBeenCalledWith('Terminal.create', 100, '/test', 'bash', [])
})

test('create - mock backend', async () => {
  await Terminal.create(101, '/test', 'bash', [], { backend: 'mock' })
  expect(terminalProcessListen).not.toHaveBeenCalled()
  expect(terminalProcessInvoke).not.toHaveBeenCalled()
  expect(rendererInvoke).toHaveBeenCalledWith('Viewlet.send', 101, 'handleData', new TextEncoder().encode('$ '))
})

test('write - mock backend stores files across commands', async () => {
  await Terminal.create(102, '/test', 'bash', [], { backend: 'mock' })
  await Terminal.write(102, 'echo hello > file.txt\r')
  await Terminal.write(102, 'cat file.txt\r')

  const text = rendererInvoke.mock.calls.map((call) => getText(call[3] as Uint8Array)).join('')
  expect(text).toContain('echo hello > file.txt')
  expect(text).toContain('cat file.txt')
  expect(text).toContain('hello')
})

test('write - real backend forwards input to pty host', async () => {
  await Terminal.create(103, '/test', 'bash', [])
  await Terminal.write(103, 'echo hello\r')
  expect(terminalProcessSend).toHaveBeenCalledWith('Terminal.write', 103, 'echo hello\r')
})

test('resize - real backend forwards dimensions to pty host', async () => {
  await Terminal.create(104, '/test', 'bash', [])
  await Terminal.resize(104, 120, 40)
  expect(terminalProcessSend).toHaveBeenCalledWith('Terminal.resize', 104, 120, 40)
})

test('resize - mock backend accepts dimensions', async () => {
  await Terminal.create(105, '/test', 'bash', [], { backend: 'mock' })
  await expect(Terminal.resize(105, 120, 40)).resolves.toBeUndefined()
  expect(terminalProcessSend).not.toHaveBeenCalled()
})

test('dispose - real backend disposes pty and removes state', async () => {
  await Terminal.create(106, '/test', 'bash', [])
  await Terminal.dispose(106)
  await Terminal.write(106, 'ignored')
  expect(terminalProcessSend).not.toHaveBeenCalled()
  expect(terminalProcessInvoke).toHaveBeenCalledWith('Terminal.dispose', 106)
})

test('dispose - mock backend removes terminal', async () => {
  await Terminal.create(107, '/test', 'bash', [], { backend: 'mock' })
  await Terminal.dispose(107)
  await expect(Terminal.write(107, 'ignored')).resolves.toBeUndefined()
  expect(terminalProcessSend).not.toHaveBeenCalled()
})

test('handleMessage - forwards xterm backend data to renderer worker', async () => {
  await Terminal.handleMessage(108, 'handleData', 'abc')
  expect(rendererInvoke).toHaveBeenCalledWith('Viewlet.send', 108, 'handleData', new TextEncoder().encode('abc'))
})

test('handleMessage - forwards exit and disposes the real terminal', async () => {
  await Terminal.create(109, '/test', 'bash', [])

  await Terminal.handleMessage(109, 'handleExit', { exitCode: 0, signal: 0 })

  expect(rendererInvoke).toHaveBeenCalledWith('Viewlet.send', 109, 'handleExit', { exitCode: 0, signal: 0 })
  expect(terminalProcessInvoke).toHaveBeenCalledWith('Terminal.dispose', 109)
  terminalProcessSend.mockClear()
  await Terminal.write(109, 'ignored')
  expect(terminalProcessSend).not.toHaveBeenCalled()
})

test('write - mock exit forwards exit and disposes the terminal', async () => {
  await Terminal.create(110, '/test', 'bash', [], { backend: 'mock' })
  rendererInvoke.mockClear()

  await Terminal.write(110, 'exit\r')

  expect(rendererInvoke).toHaveBeenCalledWith('Viewlet.send', 110, 'handleExit', { exitCode: 0, signal: 0 })
  const invocationCount = rendererInvoke.mock.calls.length
  await Terminal.write(110, 'ignored')
  expect(rendererInvoke).toHaveBeenCalledTimes(invocationCount)
})

test('handleMessage - ignores unrelated viewlet messages', async () => {
  await Terminal.handleMessage(111, 'focus', undefined)
  expect(rendererInvoke).not.toHaveBeenCalled()
})

test('forwards child environment overrides for both new and persistent terminals', async () => {
  const env = { ELECTRON_RUN_AS_NODE: '1' }
  await Terminal.create(3912, '/host', '/electron', ['devcontainer.js'], { env })
  expect(terminalProcessInvoke).toHaveBeenCalledWith('Terminal.create', 3912, '/host', '/electron', ['devcontainer.js'], { env })
  await Terminal.dispose(3912)
  await Terminal.create(3913, '/host', '/electron', ['devcontainer.js'], { env, sessionToken: 'container-session' })
  expect(terminalProcessInvoke).toHaveBeenCalledWith('Terminal.create', 3913, '/host', '/electron', ['devcontainer.js'], {
    env,
    restoreOnly: false,
    sessionToken: 'container-session',
  })
  await Terminal.dispose(3913)
})

test('only create reports a startup failure when resize, input and disposal overlap startup', async () => {
  const { promise, reject } = Promise.withResolvers()
  terminalProcessInvoke.mockReturnValueOnce(promise)
  const creation = Terminal.create(3914, '/work', 'bash', [])
  const resize = Terminal.resize(3914, 120, 40)
  const write = Terminal.write(3914, 'ls\r')
  const dispose = Terminal.dispose(3914)
  const failure = new Error('Workspace changed while starting the terminal.')
  reject(failure)

  await Promise.all([
    expect(creation).rejects.toBe(failure),
    expect(Promise.all([resize, write, dispose])).resolves.toStrictEqual([undefined, undefined, undefined]),
  ])
  expect(terminalProcessSend).not.toHaveBeenCalled()
  expect(terminalProcessInvoke).toHaveBeenCalledTimes(1)
})

test('handleMessage - exit disposes the old session before handleExit can reuse its id', async () => {
  await Terminal.create(112, '/test', 'npm', ['run', 'failing'])
  rendererInvoke.mockImplementationOnce(async (...args: unknown[]) => {
    if (args[2] === 'handleExit') {
      await Terminal.create(112, '/test', 'bash', ['-i'])
    }
  })

  await Terminal.handleMessage(112, 'handleExit', { exitCode: 1, signal: 0 })

  const calls = terminalProcessInvoke.mock.calls.map((call) => `${String(call[0])}:${String(call[1])}`)
  expect(calls.indexOf('Terminal.dispose:112')).toBeGreaterThan(-1)
  expect(calls.lastIndexOf('Terminal.create:112')).toBeGreaterThan(calls.indexOf('Terminal.dispose:112'))
  terminalProcessSend.mockClear()
  await Terminal.write(112, 'pwd\r')
  expect(terminalProcessSend).toHaveBeenCalledWith('Terminal.write', 112, 'pwd\r')
  await Terminal.dispose(112)
})
