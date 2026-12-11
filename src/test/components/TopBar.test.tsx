import { createRef } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it, vi } from 'vitest'
import { TopBar } from '../../components/layout/TopBar'
import { createI18n } from '../../config/i18n'
import type { SyncBadgeModel } from '../../components/hooks/useSyncBadge'

function syncModel(overrides: Partial<SyncBadgeModel> = {}): SyncBadgeModel {
  return {
    state: 'offline',
    statusKey: 'drive.status.offline',
    errorKey: null,
    noticeKey: null,
    canConnect: true,
    lastSyncedAt: null,
    ...overrides,
  }
}

function renderTopBar(overrides: Partial<Parameters<typeof TopBar>[0]> = {}) {
  const i18n = createI18n({ lng: 'en' })
  const triggerRef = createRef<HTMLButtonElement>()
  const props = {
    targetLanguage: 'de-DE',
    targetOptions: [
      { value: 'en-US', label: 'English (US)' },
      { value: 'de-DE', label: 'Deutsch' },
    ],
    onTargetLanguageChange: vi.fn(),
    uiLocale: 'en' as const,
    timeZone: 'UTC',
    sync: syncModel(),
    onConnectDrive: vi.fn(),
    connecting: false,
    onOpenSettings: vi.fn(),
    onOpenMenu: vi.fn(),
    menuOpen: false,
    triggerRef,
    ...overrides,
  }
  const view = render(
    <I18nextProvider i18n={i18n}>
      <TopBar {...props} />
    </I18nextProvider>,
  )
  return { i18n, props, triggerRef, view }
}

describe('TopBar', () => {
  it('shows the mark, name, target picker, Drive pill, and menu button in order', () => {
    const { i18n, triggerRef } = renderTopBar()
    const header = screen.getByRole('banner')
    const text = header.textContent ?? ''

    expect(header.querySelector('svg')).not.toBeNull()
    expect(screen.getByText(i18n.t('app.title'))).toBeInTheDocument()
    expect(screen.getByLabelText(i18n.t('topbar.targetLanguage.label'))).toBeInTheDocument()
    expect(screen.getByText(i18n.t('drive.status.offline'))).toBeInTheDocument()
    const menu = screen.getByRole('button', { name: i18n.t('nav.menu.open') })
    expect(menu).toBe(triggerRef.current)
    expect(menu).toHaveAttribute('aria-expanded', 'false')

    expect(text.indexOf(i18n.t('app.title'))).toBeLessThan(
      text.indexOf(i18n.t('drive.status.offline')),
    )
  })

  it('does not render navigation entries or an interface-language control', () => {
    const { i18n } = renderTopBar()
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(screen.queryByLabelText(i18n.t('nav.drawer.language'))).toBeNull()
    expect(screen.queryByRole('button', { name: i18n.t('nav.today') })).toBeNull()
  })

  it('reports the expanded state and opens the drawer', async () => {
    const user = userEvent.setup()
    const onOpenMenu = vi.fn()
    const { i18n } = renderTopBar({ onOpenMenu })
    const menu = screen.getByRole('button', { name: i18n.t('nav.menu.open') })
    await user.click(menu)
    expect(onOpenMenu).toHaveBeenCalledTimes(1)

    renderTopBar({ menuOpen: true })
    expect(screen.getAllByRole('button', { name: i18n.t('nav.menu.close') })[0]).toHaveAttribute(
      'aria-expanded',
      'true',
    )
  })

  it('keeps the existing target-language selector behaviour, including custom codes', async () => {
    const user = userEvent.setup()
    const onTargetLanguageChange = vi.fn()
    const { i18n } = renderTopBar({ onTargetLanguageChange })
    const select = screen.getByLabelText(i18n.t('topbar.targetLanguage.label'))

    await user.selectOptions(select, 'de-DE')
    expect(onTargetLanguageChange).toHaveBeenCalledWith('de-DE')

    await user.selectOptions(select, '__custom__')
    const input = screen.getByPlaceholderText(i18n.t('topbar.targetLanguage.customPlaceholder'))
    await user.type(input, 'pt-BR')
    await user.click(screen.getByRole('button', { name: i18n.t('topbar.targetLanguage.apply') }))
    expect(onTargetLanguageChange).toHaveBeenCalledWith('pt-BR')

    await user.selectOptions(select, '__custom__')
    await user.type(
      screen.getByPlaceholderText(i18n.t('topbar.targetLanguage.customPlaceholder')),
      'not a code',
    )
    await user.click(screen.getByRole('button', { name: i18n.t('topbar.targetLanguage.apply') }))
    expect(screen.getByText(i18n.t('topbar.targetLanguage.invalidCode'))).toBeInTheDocument()
  })

  it('offers connect when disconnected and Settings when the state is error', async () => {
    const user = userEvent.setup()
    const onConnectDrive = vi.fn()
    const onOpenSettings = vi.fn()
    const { i18n } = renderTopBar({ onConnectDrive })
    await user.click(screen.getByRole('button', { name: i18n.t('topbar.drive.connect') }))
    expect(onConnectDrive).toHaveBeenCalledTimes(1)

    renderTopBar({
      sync: syncModel({ state: 'error', statusKey: 'drive.status.error', canConnect: false }),
      onOpenSettings,
    })
    await user.click(screen.getAllByRole('button', { name: i18n.t('topbar.drive.openSettings') })[0])
    expect(onOpenSettings).toHaveBeenCalledTimes(1)
  })

  it('collapses the name, Drive label, and picker label at narrow widths without losing actions', () => {
    const { i18n } = renderTopBar()
    expect(screen.getByText(i18n.t('app.title'))).toHaveClass('max-[480px]:hidden')
    expect(screen.getByText(i18n.t('drive.status.offline'))).toHaveClass('max-[480px]:sr-only')
    expect(screen.getByText('de-DE')).toHaveClass('max-[480px]:inline')
    const menu = screen.getByRole('button', { name: i18n.t('nav.menu.open') })
    expect(menu).toHaveClass('min-h-11')
    expect(menu).toHaveClass('min-w-11')
  })
})
