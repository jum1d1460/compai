import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it, vi } from 'vitest'
import { DriveConnectionCard } from '../../components/layout/DriveConnectionCard'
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

function renderCard(overrides: Partial<Parameters<typeof DriveConnectionCard>[0]> = {}) {
  const i18n = createI18n({ lng: 'en' })
  const onConnect = vi.fn()
  const onDisconnect = vi.fn()
  render(
    <I18nextProvider i18n={i18n}>
      <DriveConnectionCard
        sync={syncModel()}
        onConnect={onConnect}
        onDisconnect={onDisconnect}
        {...overrides}
      />
    </I18nextProvider>,
  )
  return { i18n, onConnect, onDisconnect }
}

describe('DriveConnectionCard', () => {
  it('offers Connect when the session is disconnected and reports the status', async () => {
    const user = userEvent.setup()
    const { i18n, onConnect } = renderCard()
    expect(screen.getByText(i18n.t('drive.status.offline'))).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: i18n.t('topbar.drive.connect') }))
    expect(onConnect).toHaveBeenCalledTimes(1)
  })

  it('offers Disconnect when Drive is connected', async () => {
    const user = userEvent.setup()
    const { i18n, onDisconnect } = renderCard({
      sync: syncModel({ canConnect: false, state: 'saved', statusKey: 'drive.status.saved' }),
    })

    await user.click(screen.getByRole('button', { name: i18n.t('topbar.drive.disconnect') }))
    expect(onDisconnect).toHaveBeenCalledTimes(1)
    expect(
      screen.queryByRole('button', { name: i18n.t('topbar.drive.connect') }),
    ).toBeNull()
  })

  it('shows the connecting label and blocks a second click while loading', () => {
    const { i18n } = renderCard({ connecting: true })
    const button = screen.getByRole('button', { name: i18n.t('topbar.drive.connecting') })
    expect(button).toBeDisabled()
    expect(button).toHaveAttribute('aria-busy', 'true')
  })

  it('renders the passive error copy beside the status', () => {
    const { i18n } = renderCard({
      sync: syncModel({
        state: 'error',
        statusKey: 'drive.status.error',
        errorKey: 'drive.errors.network',
        canConnect: false,
      }),
    })
    expect(screen.getByText(i18n.t('drive.status.error'))).toBeInTheDocument()
    expect(screen.getByText(i18n.t('drive.errors.network'))).toBeInTheDocument()
  })
})
