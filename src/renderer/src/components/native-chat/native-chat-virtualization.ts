export const NATIVE_CHAT_VIRTUALIZE_MIN_MESSAGES = 40
export const NATIVE_CHAT_ROW_ESTIMATE_PX = 120
export const NATIVE_CHAT_ROW_OVERSCAN = 8

// Small chats stay unvirtualized to avoid paying virtualization overhead without a meaningful benefit.
export function shouldVirtualizeNativeChatMessages(count: number): boolean {
  return count >= NATIVE_CHAT_VIRTUALIZE_MIN_MESSAGES
}
