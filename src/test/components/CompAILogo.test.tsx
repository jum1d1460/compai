import { render } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { CompAILogo } from '../../components/layout/CompAILogo'

describe('CompAILogo', () => {
  it('renders an inline, decorative vector mark', () => {
    const { container } = render(<CompAILogo />)
    const svg = container.querySelector('svg')
    expect(svg).not.toBeNull()
    expect(svg).toHaveAttribute('aria-hidden', 'true')
    expect(svg).toHaveAttribute('focusable', 'false')
    expect(svg?.querySelector('title')).toBeNull()
    expect(svg?.querySelector('text')).toBeNull()
  })

  it('accepts a className without losing the mark', () => {
    const { container } = render(<CompAILogo className="h-10 w-10" />)
    const svg = container.querySelector('svg')
    expect(svg).toHaveClass('h-10')
    expect(svg).toHaveClass('w-10')
    expect(svg?.querySelectorAll('path').length).toBeGreaterThan(2)
  })
})
