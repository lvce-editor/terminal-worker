import type { Rpc } from '@lvce-editor/rpc'
import { get, set } from '../IpcState/IpcState.ts'
import * as LaunchTerminalProcess from '../LaunchTerminalProcess/LaunchTerminalProcess.ts'

const state: { generation: number; pending: Promise<Rpc> | undefined } = { generation: 0, pending: undefined }

// Connections subscribe per RPC; the transport close event fans out to them.
const rpcCloseListeners = new WeakMap<Rpc, Set<() => void>>()

const onRpcClose = (rpc: Rpc, listener: () => void): void => {
  const listeners = rpcCloseListeners.get(rpc) || new Set<() => void>()
  listeners.add(listener)
  rpcCloseListeners.set(rpc, listeners)
}

const notifyRpcClosed = (rpc: Rpc): void => {
  const listeners = rpcCloseListeners.get(rpc)
  if (!listeners) return
  rpcCloseListeners.delete(rpc)
  for (const listener of listeners) {
    listener()
  }
}

const launch = async (generation: number): Promise<Rpc> => {
  try {
    const rpc = await LaunchTerminalProcess.launchTerminalProcess(notifyRpcClosed)
    if (generation !== state.generation) {
      await rpc.dispose()
      throw new Error('Workspace changed while starting the terminal. Create a new terminal to retry.')
    }
    set(rpc)
    return rpc
  } finally {
    if (generation === state.generation) state.pending = undefined
  }
}

export const listen = async () => {
  const rpc = get()
  if (rpc) {
    return rpc
  }
  state.pending ||= launch(state.generation)
  return state.pending
}

export const invoke = (method, ...params) => {
  const rpc = get()
  if (!rpc) {
    throw new Error('RPC is not initialized')
  }
  return rpc.invoke(method, ...params)
}

interface Connection {
  closed: boolean
  // Keyed by owner so that releasing a lease removes its listener before an intentional dispose.
  readonly closeListeners: Map<object, () => void>
  readonly owners: Set<object>
  readonly ready: Promise<Rpc>
  readonly result: { rpc?: Rpc }
}
const connections: { current?: Connection } = {}

// Existing terminals retain their leased RPC; only new terminals follow the workspace.
export const resetWorkspaceConnection = (): void => {
  state.generation++
  state.pending = undefined
  connections.current = undefined
  set(undefined)
}

const handleConnectionClosed = (connection: Connection): void => {
  if (connection.closed) return
  connection.closed = true
  if (connections.current === connection) connections.current = undefined
  for (const listener of connection.closeListeners.values()) {
    listener()
  }
}

export const acquire = () => {
  if (!connections.current || (connections.current.result.rpc && connections.current.result.rpc !== get())) {
    const result: { rpc?: Rpc } = {}
    const connection: Connection = {
      closed: false,
      closeListeners: new Map(),
      owners: new Set(),
      ready: (async () => {
        const rpc = await listen()
        if (!rpc) throw new Error('Terminal connection closed')
        result.rpc = rpc
        onRpcClose(rpc, () => handleConnectionClosed(connection))
        return rpc
      })(),
      result,
    }
    connections.current = connection
  }
  const connection = connections.current
  const owner = {}
  connection.owners.add(owner)
  const release = async (): Promise<void> => {
    connection.closeListeners.delete(owner)
    if (!connection.owners.delete(owner) || connection.owners.size > 0) return
    if (connections.current === connection) connections.current = undefined
    if (get() === connection.result.rpc) set(undefined)
    await connection.result.rpc?.dispose()
  }
  // Fires once when the connection's RPC closes unexpectedly; not for an intentional release.
  const onClose = (listener: () => void): void => {
    if (connection.closed) {
      listener()
      return
    }
    connection.closeListeners.set(owner, listener)
  }
  return { onClose, ready: connection.ready, release }
}
