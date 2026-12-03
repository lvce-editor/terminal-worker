import { PlatformType } from '@lvce-editor/constants'

declare const PLATFORM: number | undefined
declare const process: { readonly env: { readonly NODE_ENV?: string } } | undefined

// TODO pass this as argument

export const getPlatformFromWorkerName = (workerName: string) => {
  if (workerName.includes('(Electron)')) {
    return PlatformType.Electron
  }
  return PlatformType.Remote
}

// eslint-disable-next-line sonarjs/function-return-type -- Tests use the existing string sentinel alongside the numbered platform IDs.
const getPlatform = (): number | 'test' => {
  if (typeof PLATFORM !== 'undefined') {
    return PLATFORM
  }
  const workerName = (globalThis as typeof globalThis & { name?: string }).name
  if (typeof workerName === 'string') {
    const workerPlatform = getPlatformFromWorkerName(workerName)
    if (workerPlatform === PlatformType.Electron) {
      return workerPlatform
    }
  }
  if (typeof process !== 'undefined' && process.env.NODE_ENV === 'test') {
    return 'test'
  }
  return PlatformType.Remote
}

export const platform = getPlatform() // TODO tree-shake this out in production
