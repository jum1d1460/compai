import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { cwd } from 'node:process'
import { describe, expect, it } from 'vitest'
import headersSource from '../../public/_headers?raw'
import redirectsSource from '../../public/_redirects?raw'
import manifestSource from '../../public/manifest.webmanifest?raw'
import indexSource from '../../index.html?raw'
import { pwaOptions } from './pwaOptions'

interface ManifestIcon {
  readonly src: string
  readonly sizes: string
  readonly type: string
  readonly purpose?: string
}

interface WebAppManifest {
  readonly id?: string
  readonly name?: string
  readonly short_name?: string
  readonly start_url?: string
  readonly scope?: string
  readonly display?: string
  readonly background_color?: string
  readonly theme_color?: string
  readonly icons?: readonly ManifestIcon[]
}

const manifest = JSON.parse(manifestSource) as WebAppManifest
const icons = manifest.icons ?? []

const publicPath = (src: string): string =>
  resolve(cwd(), 'public', src.replace(/^\/+/, ''))

const readPublic = (src: string): Buffer => readFileSync(publicPath(src))

const pngSize = (buffer: Buffer): { width: number; height: number } => ({
  width: buffer.readUInt32BE(16),
  height: buffer.readUInt32BE(20),
})

const cspDirectives = (source: string): Map<string, string[]> => {
  const line = source
    .split(/\r?\n/)
    .find((candidate) => candidate.trim().toLowerCase().startsWith('content-security-policy:'))
  if (line === undefined) throw new Error('Content-Security-Policy header is missing')

  const value = line.slice(line.indexOf(':') + 1).trim()
  const directives = new Map<string, string[]>()
  for (const part of value.split(';')) {
    const trimmed = part.trim()
    if (trimmed === '') continue
    const [name, ...tokens] = trimmed.split(/\s+/)
    directives.set(name, tokens)
  }
  return directives
}

describe('manifest', () => {
  it('has the required identity, scope, display, and colours', () => {
    expect(manifest).toMatchObject({
      id: '/',
      name: 'CompAI',
      short_name: 'CompAI',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: '#f8fafc',
      theme_color: '#863bff',
    })
  })

  it('contains exactly the required icon set', () => {
    expect(icons).toHaveLength(5)
    expect(icons).toContainEqual(
      expect.objectContaining({
        src: '/icons/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      }),
    )
    expect(icons).toContainEqual(
      expect.objectContaining({
        src: '/icons/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      }),
    )
    expect(icons).toContainEqual(
      expect.objectContaining({
        src: '/icons/maskable-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'maskable',
      }),
    )
    expect(icons).toContainEqual(
      expect.objectContaining({
        src: '/icons/maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      }),
    )
    expect(icons).toContainEqual(
      expect.objectContaining({
        src: '/icons/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      }),
    )
  })

  it('does not declare out-of-scope manifest members', () => {
    const forbidden = [
      'description',
      'lang',
      'dir',
      'shortcuts',
      'screenshots',
      'share_target',
      'file_handlers',
      'protocol_handlers',
    ]
    for (const member of forbidden) {
      expect(manifest).not.toHaveProperty(member)
    }
  })
})

describe('icons', () => {
  it('has every referenced icon file with matching MIME signature and dimensions', () => {
    for (const icon of icons) {
      expect(existsSync(publicPath(icon.src)), `${icon.src} must exist`).toBe(true)
      const buffer = readPublic(icon.src)
      expect(buffer.length, `${icon.src} must not be empty`).toBeGreaterThan(0)

      if (icon.type === 'image/png') {
        expect(
          buffer.subarray(0, 8),
          `${icon.src} must have a PNG signature`,
        ).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
        const [width, height] = icon.sizes.split('x').map(Number)
        expect(pngSize(buffer), `${icon.src} must match ${icon.sizes}`).toEqual({
          width,
          height,
        })
      } else {
        const svg = buffer.toString('utf8')
        expect(icon.type).toBe('image/svg+xml')
        expect(svg, `${icon.src} must be an SVG`).toMatch(/<svg[\s>]/)
        expect(svg, `${icon.src} must declare a viewBox`).toContain('viewBox=')
      }
    }
  })

  it('declares 192 and 512 maskable icons that exist', () => {
    for (const size of [192, 512]) {
      const icon = icons.find(
        (candidate) => candidate.purpose === 'maskable' && candidate.sizes === `${size}x${size}`,
      )
      expect(icon, `a ${size}x${size} maskable icon is required`).toBeDefined()
      expect(existsSync(publicPath(icon?.src ?? ''))).toBe(true)
    }
  })

  it('has an opaque 180x180 Apple touch icon', () => {
    expect(existsSync(publicPath('/icons/apple-touch-icon.png')), 'apple-touch-icon.png must exist').toBe(true)
    const buffer = readPublic('/icons/apple-touch-icon.png')
    expect(
      buffer.subarray(0, 8),
      'apple-touch-icon.png must have a PNG signature',
    ).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))
    expect(pngSize(buffer)).toEqual({ width: 180, height: 180 })
  })
})

describe('redirects', () => {
  it('contains the single SPA fallback and no redirect status', () => {
    expect(redirectsSource.trim()).toBe('/* /index.html 200')
    expect(redirectsSource).not.toMatch(/\s30[12]\s/)
  })
})

describe('headers', () => {
  it('contains the required security headers', () => {
    expect(headersSource).toContain('X-Content-Type-Options: nosniff')
    expect(headersSource).toContain('X-Frame-Options: DENY')
    expect(headersSource).toContain('Referrer-Policy: strict-origin-when-cross-origin')
    expect(headersSource).toContain('Cross-Origin-Opener-Policy: same-origin-allow-popups')
    expect(headersSource).toContain(
      'Permissions-Policy: camera=(), microphone=(), geolocation=()',
    )
  })

  it('parses the CSP into the required directive map', () => {
    const directives = cspDirectives(headersSource)
    expect(directives.get('default-src')).toEqual(["'self'"])
    expect(directives.get('base-uri')).toEqual(["'self'"])
    expect(directives.get('object-src')).toEqual(["'none'"])
    expect(directives.get('frame-ancestors')).toEqual(["'none'"])
    expect(directives.get('form-action')).toEqual(["'self'"])
    expect(directives.get('style-src')).toEqual(["'self'"])
    expect(directives.get('worker-src')).toEqual(["'self'"])
    expect(directives.get('manifest-src')).toEqual(["'self'"])
    expect(directives.get('frame-src')).toEqual(['https://accounts.google.com'])

    const script = directives.get('script-src') ?? []
    expect(script).toContain("'self'")
    expect(script).toContain('https://accounts.google.com')
    expect(script).not.toContain("'unsafe-eval'")
    expect(script).not.toContain("'unsafe-inline'")
    expect(script).not.toContain('data:')
    expect(script).not.toContain('blob:')
    expect(script).not.toContain('*')

    const img = directives.get('img-src') ?? []
    expect(img).toContain("'self'")
    expect(img).toContain('data:')
    expect(img).toContain('https://*.googleusercontent.com')

    expect(directives.get('font-src')).toEqual(["'self'", 'data:'])

    const connect = directives.get('connect-src') ?? []
    for (const origin of [
      "'self'",
      'https://accounts.google.com',
      'https://www.googleapis.com',
      'https://oauth2.googleapis.com',
      'https://content.googleapis.com',
      'https:',
      'http://localhost:*',
      'http://127.0.0.1:*',
    ]) {
      expect(connect, `connect-src must include ${origin}`).toContain(origin)
    }
    expect(connect).not.toContain('http://[::1]:*')
    expect(directives.has('upgrade-insecure-requests')).toBe(false)
  })

  it('sets revalidation and immutable cache rules', () => {
    expect(headersSource).toMatch(/^\/\s*\n\s+Cache-Control: no-cache$/m)
    expect(headersSource).toMatch(/^\/index\.html\s*\n\s+Cache-Control: no-cache$/m)
    expect(headersSource).toMatch(/^\/sw\.js\s*\n\s+Cache-Control: no-cache$/m)
    expect(headersSource).toMatch(/^\/registerSW\.js\s*\n\s+Cache-Control: no-cache$/m)
    expect(headersSource).toMatch(/^\/manifest\.webmanifest\s*\n\s+Cache-Control: no-cache$/m)
    expect(headersSource).toMatch(
      /^\/assets\/\*\s*\n\s+Cache-Control: public, max-age=31536000, immutable$/m,
    )
    expect(headersSource).toMatch(/^\/icons\/\*\s*\n\s+Cache-Control: public, max-age=86400$/m)
    expect(headersSource).toMatch(/^\/favicon\.svg\s*\n\s+Cache-Control: public, max-age=86400$/m)
  })
})

describe('document head', () => {
  it('links the manifest, theme colour, Apple icon, and one non-blocking GIS script', () => {
    const manifestLinks = indexSource.match(/<link[^>]+rel=["']manifest["'][^>]*>/gi) ?? []
    expect(manifestLinks).toHaveLength(1)
    expect(manifestLinks[0]).toContain('/manifest.webmanifest')

    const theme = indexSource.match(/<meta[^>]+name=["']theme-color["'][^>]*>/i)
    expect(theme?.[0]).toContain('#863bff')

    const apple = indexSource.match(/<link[^>]+rel=["']apple-touch-icon["'][^>]*>/i)
    expect(apple?.[0]).toContain('/icons/apple-touch-icon.png')

    const gisScripts =
      indexSource.match(/<script[^>]+https:\/\/accounts\.google\.com\/gsi\/client[^>]*>/gi) ?? []
    expect(gisScripts).toHaveLength(1)
    expect(gisScripts[0]).toMatch(/\basync\b/)
    expect(gisScripts[0]).toMatch(/\bdefer\b/)

    const manifestPosition = indexSource.indexOf('/manifest.webmanifest')
    const gisPosition = indexSource.indexOf('https://accounts.google.com/gsi/client')
    expect(manifestPosition).toBeGreaterThan(-1)
    expect(gisPosition).toBeGreaterThan(manifestPosition)
  })
})

describe('PWA options', () => {
  it('uses the required generation and registration strategy', () => {
    expect(pwaOptions.strategies).toBe('generateSW')
    expect(pwaOptions.registerType).toBe('autoUpdate')
    expect(pwaOptions.injectRegister).toBe('script-defer')
    expect(pwaOptions.manifest).toBe(false)
    expect(pwaOptions.filename).toBe('sw.js')
    expect(pwaOptions.devOptions.enabled).toBe(false)
    expect(pwaOptions.workbox.navigateFallback).toBe('/index.html')
    expect(pwaOptions.workbox.runtimeCaching).toEqual([])
  })

  it('covers emitted chunks and fonts in the precache glob', () => {
    const glob = pwaOptions.workbox.globPatterns.join(',')
    expect(glob).toContain('js')
    expect(glob).toContain('woff')
    expect(glob).toContain('woff2')
  })

  it('denies API and auth paths from the navigation fallback', () => {
    const denylist = pwaOptions.workbox.navigateFallbackDenylist
    expect(denylist).toHaveLength(4)
    for (const path of ['/api/turn', '/v1/chat/completions', '/oauth', '/oauth2/token', '/drive/file']) {
      expect(denylist.some((pattern) => pattern.test(path)), `${path} must be denied`).toBe(true)
    }
  })
})
