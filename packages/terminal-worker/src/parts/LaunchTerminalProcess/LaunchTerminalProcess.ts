import type { Rpc } from '@lvce-editor/rpc'
import { PlatformType } from '@lvce-editor/constants'
import { createElectronRpc } from '../IpcParentWithElectron/IpcParentWithElectron.ts'
import { createWebSocketRpc } from '../IpcParentWithWebSocket/IpcParentWithWebSocket.ts'
import { get, set } from '../IpcState/IpcState.ts'
import { platform } from '../Platform/Platform.ts'
import { VError } from '../VError/VError.ts'

const doCreate = (onClose: () => void) => {
  const options = {
    initialCommand: 'HandleMessagePortForTerminalProcess.handleMessagePortForTerminalProcess',
    name: 'Terminal Process',
    type: 'terminal-process',
  }
  if (platform === PlatformType.Electron) {
    return createElectronRpc({ ...options, onClose })
  }
  return createWebSocketRpc({ ...options, onClose })
}

// onRpcClose runs only for a connection that finished launching; a close during launch fails the launch instead.
export const launchTerminalProcess = async (onRpcClose?: (rpc: Rpc) => void) => {
  try {
    const connection: { closed: boolean; rpc?: Rpc } = { closed: false }
    const onClose = (): void => {
      connection.closed = true
      if (connection.rpc && get() === connection.rpc) set(undefined)
      if (connection.rpc) onRpcClose?.(connection.rpc)
    }
    const rpc = await doCreate(onClose)
    connection.rpc = rpc
    if (connection.closed) {
      await rpc.dispose()
      throw new Error('Terminal connection closed during initialization')
    }
    return rpc
  } catch (error) {
    throw new VError(error, 'Failed to create terminal connection')
  }
}
