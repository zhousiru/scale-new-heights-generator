import { renderAvatar } from '../render/avatar'
import { ensureAvatarFontLoaded, isAvatarFontReady } from '../render/font'
import type { AvatarWorkerRequest } from '../config/workerProtocol'
import { createLatestRenderCache, type ImageWorkerResponse } from '../../shared/worker/imageWorker'
import { postImageWorkerResult } from '../../shared/worker/imageWorkerResult'

const cachedRender = createLatestRenderCache<Awaited<ReturnType<typeof renderAvatar>>>()

void ensureAvatarFontLoaded()

self.onmessage = async (e: MessageEvent<AvatarWorkerRequest>) => {
  const { type, id, controls } = e.data

  try {
    await ensureAvatarFontLoaded()
    const key = `${isAvatarFontReady() ? '1' : '0'}:${JSON.stringify(controls)}`
    const result = await cachedRender(key, () => renderAvatar(controls))
    await postImageWorkerResult(id, type, result, controls.flash, controls.flashStops)
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : '渲染失败。'
    const response: ImageWorkerResponse = { type: 'error', id, message }
    postMessage(response)
  }
}
