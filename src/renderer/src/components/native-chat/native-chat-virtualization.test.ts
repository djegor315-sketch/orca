import { describe, expect, it } from 'vitest'
import {
  NATIVE_CHAT_ROW_ESTIMATE_PX,
  NATIVE_CHAT_ROW_OVERSCAN,
  NATIVE_CHAT_VIRTUALIZE_MIN_MESSAGES,
  shouldVirtualizeNativeChatMessages
} from './native-chat-virtualization'

describe('native chat virtualization policy', () => {
  it('exposes the row sizing and overscan policy', () => {
    expect(NATIVE_CHAT_ROW_ESTIMATE_PX).toBe(120)
    expect(NATIVE_CHAT_ROW_OVERSCAN).toBe(8)
  })

  it('virtualizes at the minimum message count and above', () => {
    expect(NATIVE_CHAT_VIRTUALIZE_MIN_MESSAGES).toBe(40)
    expect(shouldVirtualizeNativeChatMessages(39)).toBe(false)
    expect(shouldVirtualizeNativeChatMessages(40)).toBe(true)
    expect(shouldVirtualizeNativeChatMessages(41)).toBe(true)
  })
})
