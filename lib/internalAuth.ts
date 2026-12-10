import crypto from 'crypto'
import { NextResponse } from 'next/server'

export function authorize(request: Request): NextResponse | null {
  const expectedSecret = process.env.INTERNAL_SERVICE_SECRET
  if (expectedSecret) {
    const provided = request.headers.get('x-internal-secret') ?? ''
    const a = Buffer.from(provided)
    const b = Buffer.from(expectedSecret)
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }
  } else if (process.env.NODE_ENV === 'production') {
    return NextResponse.json(
      { error: 'INTERNAL_SERVICE_SECRET not configured' },
      { status: 503 }
    )
  }
  return null
}
