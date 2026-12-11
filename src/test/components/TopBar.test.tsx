import { createRef } from 'react'
import { render, screen, within } from '@testing-library/react'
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
    sync: syncModel(),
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
  it('renders only the mark, name, passive language badge, passive Drive state and menu', () => {
    const { i18n, triggerRef } = renderTopBar()
    const header = screen.getByRole('banner')

    expect(header.querySelector('svg')).not.toBeNull()
    expect(screen.getByText(i18n.t('app.title'))).toBeInTheDocument()
    expect(
      screen.getByRole('group', {
        name: i18n.t('topbar.targetLanguage.current', { language: 'Deutsch' }),
      }),
    ).toBeInTheDocument()
    expect(screen.getByText(i18n.t('drive.status.offline'))).toBeInTheDocument()

    const buttons = within(header).getAllByRole('button')
    expect(buttons).toHaveLength(1)
    const menu = buttons[0]
    expect(menu).toBe(triggerRef.current)
    expect(menu).toHaveAccessibleName(i18n.t('nav.menu.open'))
    expect(menu).toHaveAttribute('aria-expanded', 'false')

    expect(within(header).queryByRole('combobox')).toBeNull()
    expect(within(header).queryByRole('textbox')).toBeNull()
    expect(within(header).queryByRole('navigation')).toBeNull()
  })

  it('never exposes configuration or connection actions in the header', () => {
    const { i18n } = renderTopBar()
    const header = screen.getByRole('banner')

    expect(
      within(header).queryByRole('button', { name: i18n.t('topbar.drive.connect') }),
    ).toBeNull()
    expect(
      within(header).queryByRole('button', { name: i18n.t('topbar.drive.openSettings') }),
    ).toBeNull()
    expect(
      within(header).queryByLabelText(i18n.t('topbar.targetLanguage.label')),
    ).toBeNull()
    expect(
      within(header).queryByLabelText(i18n.t('nav.drawer.language')),
    ).toBeNull()
  })

  it('reports the expanded state and opens the drawer', async () => {
    const user = userEvent.setup()
    const onOpenMenu = vi.fn()
    const { i18n } = renderTopBar({ onOpenMenu })
    const menu = screen.getByRole('button', { name: i18n.t('nav.menu.open') })
    await user.click(menu)
    expect(onOpenMenu).toHaveBeenCalledTimes(1)

    renderTopBar({ menuOpen: true })
    const openMenus = screen.getAllByRole('button', { name: i18n.t('nav.menu.close') })
    expect(openMenus[0]).toHaveAttribute('aria-expanded', 'true')
  })

  it('shows the passive Drive error copy without offering an action', () => {
    const { i18n } = renderTopBar({
      sync: syncModel({
        state: 'error',
        statusKey: 'drive.status.error',
        errorKey: 'drive.errors.tokenExpired',
        canConnect: false,
      }),
    })

    const header = screen.getByRole('banner')
    expect(within(header).getByText(i18n.t('drive.status.error'))).toBeInTheDocument()
    expect(within(header).getByText(i18n.t('drive.errors.tokenExpired'))).toBeInTheDocument()
    expect(within(header).getAllByRole('button')).toHaveLength(1)
  })

  it('keeps the language label, Drive label and menu target usable at narrow widths', () => {
    const { i18n } = renderTopBar()
    expect(screen.getByText('Deutsch')).toHaveClass('max-[480px]:hidden')
    expect(screen.getByText('de-DE')).toHaveClass('max-[480px]:inline')
    expect(screen.getByText(i18n.t('drive.status.offline'))).toHaveClass('max-[480px]:sr-only')
    const menu = screen.getByRole('button', { name: i18n.t('nav.menu.open') })
    expect(menu).toHaveClass('min-h-11')
    expect(menu).toHaveClass('min-w-11')
  })
})
