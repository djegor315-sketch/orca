// @vitest-environment happy-dom
import '@testing-library/jest-dom/vitest'

import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import type { NativeChatMessage } from '../../../../shared/native-chat-types'
import type { NativeChatLiveSession } from './use-native-chat-live-session'
import { NativeChatMessageList } from './NativeChatMessageList'
import { NATIVE_CHAT_VIRTUALIZE_MIN_MESSAGES } from './native-chat-virtualization'

const scrollToIndex = vi.fn()

vi.mock('@tanstack/react-virtual', () => ({
  useVirtualizer: ({ count }: { count: number }) => ({
    getTotalSize: () => count * 120,
    getVirtualItems: () =>
      Array.from({ length: Math.min(count, 2) }, (_, index) => ({
        index,
        key: `virtual-${index}`,
        start: index * 132
      })),
    measureElement: vi.fn(),
    scrollToIndex
  })
}))

function makeMessages(count: number): NativeChatMessage[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `message-${index}`,
    role: 'assistant',
    blocks: [{ type: 'text', text: `Message ${index}` }],
    timestamp: index,
    source: 'transcript'
  }))
}

function makeSession(count: number): NativeChatLiveSession {
  return {
    messages: makeMessages(count),
    status: 'ready',
    sessionId: 'session-1',
    agent: 'codex',
    hasMore: false,
    loadingEarlier: false,
    loadEarlier: vi.fn()
  }
}

function renderMessageList(count: number): void {
  render(
    <NativeChatMessageList
      session={makeSession(count)}
      isWorking={false}
      expandSignal={false}
      fontScale={1}
    />
  )
}

describe('NativeChatMessageList', () => {
  afterEach(() => {
    cleanup()
    scrollToIndex.mockClear()
  })

  it('renders every short transcript row in natural flow', () => {
    renderMessageList(NATIVE_CHAT_VIRTUALIZE_MIN_MESSAGES - 1)

    expect(screen.getAllByText(/^Message \d+$/)).toHaveLength(
      NATIVE_CHAT_VIRTUALIZE_MIN_MESSAGES - 1
    )
    expect(document.querySelector('[data-index]')).toBeNull()
  })

  it('renders a long transcript as a measured virtual window', () => {
    renderMessageList(NATIVE_CHAT_VIRTUALIZE_MIN_MESSAGES)

    expect(screen.getAllByText(/^Message \d+$/)).toHaveLength(2)
    expect(document.querySelectorAll('[data-index]')).toHaveLength(2)
    expect(document.querySelector('[data-index="0"]')).toHaveClass('absolute')
  })

  it('opens a long transcript at its latest message', () => {
    renderMessageList(NATIVE_CHAT_VIRTUALIZE_MIN_MESSAGES)

    expect(scrollToIndex).toHaveBeenCalledWith(NATIVE_CHAT_VIRTUALIZE_MIN_MESSAGES - 1, {
      align: 'end'
    })
  })
})
