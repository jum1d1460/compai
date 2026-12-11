import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it, vi } from 'vitest'
import { PedagogyBar } from '../../components/studio/PedagogyBar'
import { createI18n } from '../../config/i18n'
import { makeMemory } from '../fixtures/memoryFixture'

describe('PedagogyBar', () => {
  it('commits register changes and domain on blur', async () => {
    const user = userEvent.setup()
    const i18n = createI18n({ lng: 'en' })
    const onPatch = vi.fn(async () => undefined)
    const memory = makeMemory()

    render(
      <I18nextProvider i18n={i18n}>
        <PedagogyBar memory={memory} onPatch={onPatch} />
      </I18nextProvider>,
    )

    await user.selectOptions(
      screen.getByLabelText(i18n.t('studio.pedagogy.register')),
      'formal',
    )
    expect(onPatch).toHaveBeenCalledWith({ register: 'formal' })

    const domain = screen.getByLabelText(i18n.t('studio.pedagogy.domain'))
    await user.clear(domain)
    await user.type(domain, 'software engineering')
    await user.tab()
    await waitFor(() => {
      expect(onPatch).toHaveBeenCalledWith({ domain_context: 'software engineering' })
    })
  })
})
