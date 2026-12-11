import { describe, expect, it } from 'vitest'
import appSource from '../App.tsx?raw'
import viteConfigSource from '../../vite.config.ts?raw'

describe('UI setup', () => {
  it('configures Tailwind v4 through the Vite plugin', () => {
    expect(viteConfigSource).toContain('tailwindcss')
    expect(viteConfigSource).toContain('@tailwindcss/vite')
  })

  it('renders the shell instead of the Vite starter', () => {
    expect(appSource).toContain('AppShell')
    expect(appSource).not.toContain('Get started')
    expect(appSource).not.toContain('Count is')
  })
})
