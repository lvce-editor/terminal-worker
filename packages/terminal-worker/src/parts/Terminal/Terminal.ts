import type { Rpc } from '@lvce-editor/rpc'
import { RendererWorker } from '@lvce-editor/rpc-registry'
import * as TerminalBackendType from '../TerminalBackendType/TerminalBackendType.ts'
import * as TerminalMockBackend from '../TerminalMockBackend/TerminalMockBackend.ts'
import * as TerminalProcess from '../TerminalProcess/TerminalProcess.ts'
import * as TerminalState from '../TerminalState/TerminalState.ts'
import * as ToUint8Array from '../ToUint8Array/ToUint8Array.ts'

interface Session {
  readonly connection: ReturnType<typeof TerminalProcess.acquire>
  readonly ready: Promise<Rpc | undefined>
}

const closing = new Set<number>()
const sessions = new Map<number, Session>()

const escape = '\u{1B}'
const connectionLostMessage = `\r\n${escape}[31m[Terminal process connection lost. Create a new terminal to continue.]${escape}[0m\r\n`

const forwardData = async (id: number, data: unknown): Promise<void> => {
  const parsedData = ToUint8Array.toUint8Array(data)
  await RendererWorker.invoke('Viewlet.send', id, 'handleData', parsedData)
}

// Writes the error into the terminal but keeps it visible: handleExit would dispose the viewlet and hide the message.
const handleConnectionLost = async (id: number, session: Session): Promise<void> => {
  if (sessions.get(id) !== session) return
  sessions.delete(id)
  TerminalState.remove(id)
  try {
    await forwardData(id, connectionLostMessage)
  } catch {
    // The renderer may already be gone; there is no terminal left to show the error in.
  }
}

// Disposes the exited session before the renderer is told, so handleExit can start a new terminal under the same id.
const forwardExit = async (id: number, data: unknown): Promise<void> => {
  try {
    await dispose(id)
  } finally {
    await RendererWorker.invoke('Viewlet.send', id, 'handleExit', data)
  }
}

export const create = async (
  id: number,
  cwd: string,
  command: string,
  args: readonly string[],
  options: {
    readonly backend?: string
    readonly env?: Readonly<Record<string, string>>
    readonly sessionToken?: string
    readonly restoreOnly?: boolean
  } = {},
): Promise<{ attached: boolean } | undefined> => {
  if (TerminalState.get(id) || closing.has(id)) throw new Error(`Terminal ${id} already exists`)
  const backend = options.backend || TerminalBackendType.Real
  TerminalState.set(id, {
    backend,
  })
  if (backend === TerminalBackendType.Mock) {
    TerminalMockBackend.create(
      id,
      cwd,
      (data) => forwardData(id, data),
      (data) => forwardExit(id, data),
    )
    return
  }
  const connection = TerminalProcess.acquire()
  const ready = (async () => {
    const rpc = await connection.ready
    const spawnOptions = {
      ...(options.env && { env: options.env }),
      ...(options.sessionToken && { restoreOnly: options.restoreOnly === true, sessionToken: options.sessionToken }),
    }
    return options.env || options.sessionToken
      ? rpc.invoke('Terminal.create', id, cwd, command, args, spawnOptions)
      : rpc.invoke('Terminal.create', id, cwd, command, args)
  })()
  // Only create reports a startup error. Commands waiting for that terminal have no process to act on.
  const session: Session = {
    connection,
    ready: (async () => {
      try {
        const result = await ready
        if (result?.attached === false) {
          return undefined
        }
      } catch {
        return undefined
      }
      return connection.ready
    })(),
  }
  sessions.set(id, session)
  // A lease holds one close listener. Reject a create still waiting on the dead RPC so it cannot hang.
  const lost = new Promise<never>((_resolve, reject) => {
    connection.onClose(() => {
      void handleConnectionLost(id, session)
      reject(new Error('Terminal connection lost'))
    })
  })
  try {
    const result = await Promise.race([ready, lost])
    if (result?.attached === false) {
      sessions.delete(id)
      TerminalState.remove(id)
      await connection.release()
    }
    return result
  } catch (error) {
    if (sessions.get(id) === session) {
      sessions.delete(id)
      TerminalState.remove(id)
    }
    await connection.release()
    throw error
  }
}

export const handleMessage = async (id: number, method: string, data: unknown): Promise<void> => {
  if (method === 'handleRestore') {
    await RendererWorker.invoke('Viewlet.send', id, 'handleRestore', data)
    return
  }
  if (method === 'handleData') {
    await forwardData(id, data)
    return
  }
  if (method === 'handleExit') {
    await forwardExit(id, data)
  }
}

export const write = async (id: number, data: string): Promise<void> => {
  const terminal = TerminalState.get(id)
  if (!terminal) {
    return
  }
  if (terminal.backend === TerminalBackendType.Mock) {
    await TerminalMockBackend.write(id, data)
    return
  }
  const session = sessions.get(id)
  if (!session) return
  const rpc = await session.ready
  if (!rpc || sessions.get(id) !== session) return
  rpc.send('Terminal.write', id, data)
}

export const resize = async (id: number, columns: number, rows: number): Promise<void> => {
  const terminal = TerminalState.get(id)
  if (!terminal) {
    return
  }
  if (terminal.backend === TerminalBackendType.Mock) {
    TerminalMockBackend.resize(id, columns, rows)
    return
  }
  const session = sessions.get(id)
  if (!session) return
  const rpc = await session.ready
  if (!rpc || sessions.get(id) !== session) return
  rpc.send('Terminal.resize', id, columns, rows)
}

export const dispose = async (id: number): Promise<void> => {
  const terminal = TerminalState.get(id)
  const session = sessions.get(id)
  TerminalState.remove(id)
  sessions.delete(id)
  if (terminal?.backend === TerminalBackendType.Mock) {
    TerminalMockBackend.dispose(id)
  } else if (session) {
    closing.add(id)
    try {
      const rpc = await session.ready
      await rpc?.invoke('Terminal.dispose', id)
    } finally {
      closing.delete(id)
      await session.connection.release()
    }
  }
}
