import { createReadStream } from 'node:fs'
import { open, stat } from 'node:fs/promises'
import type { AgentType, NativeChatMessage } from '../../shared/native-chat-types'
import { errorMessage } from '../ai-vault/session-scanner-values'
import { resolveSessionFilePath, type ResolveSessionFileOptions } from './session-file-resolver'
import {
  decodeClaudeTranscriptLine,
  decodeCodexTranscriptLine,
  decodeGrokTranscriptLine
} from './transcript-line-decoders'
import { decodeTranscriptStream } from './transcript-stream-lines'

export type ReadTranscriptResult = { messages: NativeChatMessage[] } | { error: string }

export type ReadTranscriptOptions = ResolveSessionFileOptions & {
  /** Resolve directly to this file, skipping path discovery (used by tests). */
  filePath?: string
}

const INITIAL_TRANSCRIPT_WINDOW_BYTES = 1024 * 1024
const LINE_START_PROBE_BYTES = 64 * 1024

function lineDecoderForAgent(
  agent: AgentType
): ((line: string, fallbackId: string) => NativeChatMessage | null) | null {
  if (agent === 'claude') {
    return decodeClaudeTranscriptLine
  }
  if (agent === 'codex') {
    return decodeCodexTranscriptLine
  }
  if (agent === 'grok') {
    return decodeGrokTranscriptLine
  }
  return null
}

/**
 * Read the ENTIRE Claude/Codex JSONL transcript for an agent + session id into
 * the NativeChatMessage model. Unlike the AI-Vault preview scan, this applies
 * NO message cap. Unknown record types are skipped rather than throwing, so a
 * single malformed/unrecognized line cannot fail the whole read. The per-line
 * record-to-message mapping is shared with the live tailer.
 */
export async function readNativeChatTranscript(
  agent: AgentType,
  sessionId: string,
  options: ReadTranscriptOptions = {}
): Promise<ReadTranscriptResult> {
  const filePath = options.filePath ?? (await resolveSessionFilePath(agent, sessionId, options))
  if (!filePath) {
    return { error: `No transcript found for ${agent} session ${sessionId}` }
  }
  try {
    const decode = lineDecoderForAgent(agent)
    return decode
      ? { messages: await readTranscript(filePath, decode) }
      : { error: `Unsupported agent for native chat transcript: ${agent}` }
  } catch (err) {
    return { error: errorMessage(err) }
  }
}

/** Read only the newest messages, growing the byte window backwards as needed. */
export async function readNativeChatTranscriptWindow(
  agent: AgentType,
  sessionId: string,
  limit: number,
  options: ReadTranscriptOptions = {}
): Promise<ReadTranscriptResult> {
  const filePath = options.filePath ?? (await resolveSessionFilePath(agent, sessionId, options))
  if (!filePath) {
    return { error: `No transcript found for ${agent} session ${sessionId}` }
  }
  const decode = lineDecoderForAgent(agent)
  if (!decode) {
    return { error: `Unsupported agent for native chat transcript: ${agent}` }
  }

  try {
    const size = (await stat(filePath)).size
    if (size === 0) {
      return { messages: [] }
    }
    let windowBytes = Math.min(INITIAL_TRANSCRIPT_WINDOW_BYTES, size)
    while (true) {
      const requestedStart = Math.max(0, size - windowBytes)
      const start = await findTranscriptLineStart(filePath, requestedStart, size)
      const stream = createReadStream(filePath, { encoding: 'utf-8', start, end: size - 1 })
      const { messages } = await decodeTranscriptStream(stream, filePath, start, decode, true)
      if (messages.length >= limit || requestedStart === 0) {
        return { messages: messages.slice(-limit) }
      }
      windowBytes = Math.min(windowBytes * 2, size)
    }
  } catch (err) {
    return { error: errorMessage(err) }
  }
}

/** Move a byte offset to the first complete JSONL record that follows it. */
export async function findTranscriptLineStart(
  filePath: string,
  requestedStart: number,
  end?: number
): Promise<number> {
  if (requestedStart <= 0) {
    return 0
  }
  const fileEnd = end ?? (await stat(filePath)).size
  const handle = await open(filePath, 'r')
  try {
    let cursor = requestedStart
    while (cursor < fileEnd) {
      const length = Math.min(LINE_START_PROBE_BYTES, fileEnd - cursor)
      const buffer = Buffer.allocUnsafe(length)
      const { bytesRead } = await handle.read(buffer, 0, length, cursor)
      if (bytesRead === 0) {
        break
      }
      const newline = buffer.subarray(0, bytesRead).indexOf(0x0a)
      if (newline !== -1) {
        return cursor + newline + 1
      }
      cursor += bytesRead
    }
    return fileEnd
  } finally {
    await handle.close()
  }
}

async function readTranscript(
  filePath: string,
  decode: (line: string, fallbackId: string) => NativeChatMessage | null
): Promise<NativeChatMessage[]> {
  const stream = createReadStream(filePath, { encoding: 'utf-8' })
  const { messages } = await decodeTranscriptStream(stream, filePath, 0, decode, true)
  return messages
}
