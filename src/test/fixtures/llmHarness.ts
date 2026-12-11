export interface CapturedRequest {
  readonly url: string
  readonly init: RequestInit | undefined
  readonly body: unknown
}

export interface StubStep {
  readonly status?: number
  readonly content?: string
  readonly json?: () => Promise<unknown>
  readonly transportError?: unknown
  readonly pending?: boolean
}

export interface StubTransport {
  readonly fetchImpl: typeof fetch
  readonly requests: readonly CapturedRequest[]
}

function stubResponse(status: number, json: () => Promise<unknown>): Response {
  const ok = status >= 200 && status < 300
  return { ok, status, json } as unknown as Response
}

function contentBody(content: string): unknown {
  return { choices: [{ message: { content } }] }
}

export function createStubTransport(
  input: string | StubStep | readonly StubStep[],
): StubTransport {
  const steps: readonly StubStep[] =
    typeof input === 'string' ? [{ content: input }] : Array.isArray(input) ? input : [input]
  const requests: CapturedRequest[] = []
  let index = 0

  const fetchImpl: typeof fetch = (url, init) => {
    requests.push({ url: String(url), init, body: init?.body })
    const step = steps[Math.min(index, steps.length - 1)] ?? {}
    index += 1
    if (step.pending === true) return new Promise<Response>(() => undefined)
    if (step.transportError !== undefined) return Promise.reject(step.transportError)
    const status = step.status ?? 200
    const json = step.json ?? (() => Promise.resolve(contentBody(step.content ?? '')))
    return Promise.resolve(stubResponse(status, json))
  }

  return { fetchImpl, requests }
}

export function captureRequest(transport: StubTransport): CapturedRequest {
  const last = transport.requests[transport.requests.length - 1]
  if (last === undefined) throw new Error('no_request_captured')
  return last
}
