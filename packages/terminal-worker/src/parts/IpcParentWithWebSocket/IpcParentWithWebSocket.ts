import { WebSocketRpcParent, WebSocketRpcParent2 } from '@lvce-editor/rpc'
import { RendererWorker } from '@lvce-editor/rpc-registry'
import * as Assert from '../Assert/Assert.ts'
import * as CommandMapRef from '../CommandMapRef/CommandMapRef.ts'
import { createElectronRpc } from '../IpcParentWithElectron/IpcParentWithElectron.ts'

interface WebSocketConnection {
  readonly protocols: string[]
  readonly type?: string
  readonly url: string
}

const isWebSocketCapabilityMissing = (error: unknown): boolean => {
  return (
    error instanceof Error &&
    (error.message.includes('WebSocketCapability.create') || error.message.includes('module WebSocketCapability not found')) &&
    /command not found|not found/i.test(error.message)
  )
}

// Returns undefined when the renderer worker has no WebSocketCapability, so callers fall back to WebSocketRpcParent2.
const getWebSocketConnection = async (type: string): Promise<WebSocketConnection | undefined> => {
  try {
    return (await RendererWorker.invoke('WebSocketCapability.create', type)) as WebSocketConnection
  } catch (error) {
    if (!isWebSocketCapabilityMissing(error)) {
      throw error
    }
    return undefined
  }
}

export const createWebSocketRpc = async ({ onClose, type }: { type: string; onClose?: () => void }) => {
  Assert.string(type)
  const connection = await getWebSocketConnection(type)
  if (!connection) {
    return WebSocketRpcParent2.create({
      commandMap: CommandMapRef.commandMapRef,
      type,
    })
  }
  if (connection.type === 'message-port') {
    return createElectronRpc({ initialCommand: 'HandleMessagePortForTerminalProcess.handleMessagePortForTerminalProcess', onClose })
  }
  const { protocols, url } = connection
  const webSocket = new WebSocket(url, protocols)
  if (onClose) webSocket.addEventListener('close', onClose, { once: true })
  return WebSocketRpcParent.create({
    commandMap: CommandMapRef.commandMapRef,
    webSocket,
  })
}
