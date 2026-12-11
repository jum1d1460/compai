import { useRef, useState } from 'react'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { I18nextProvider } from 'react-i18next'
import { describe, expect, it, vi } from 'vitest'
import { MobileNavDrawer } from '../../components/layout/MobileNavDrawer'
import { createI18n } from '../../config/i18n'
import type { SyncBadgeModel } from '../../components/hooks/useSyncBadge'
import type { UILocale } from '../../types/memory'
import type { ViewId } from '../../types/ui'

const TARGET_OPTIONS = [
  { value: 'en-US', label: 'English (US)' },
  { value: 'de-DE', label: 'Deutsch' },
]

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

interface HarnessProps {
  readonly initialOpen?: boolean
  readonly initialView?: ViewId
  readonly initialLocale?: UILocale
  readonly initialTarget?: string
  readonly sync?: SyncBadgeModel
  readonly connecting?: boolean
  readonly onConnectDrive?: () => void
  readonly onDisconnectDrive?: () => void
  readonly onTargetChange?: (code: string) => void
}

function Harness({
  initialOpen = false,
  initialView = 'today',
  initialLocale = 'en',
  initialTarget = 'de-DE',
  sync = syncModel(),
  connecting = false,
  onConnectDrive = () => undefined,
  onDisconnectDrive = () => undefined,
  onTargetChange = () => undefined,
}: HarnessProps) {
  const triggerRef = useRef<HTMLButtonElement>(null)
  const [open, setOpen] = useState(initialOpen)
  const [view, setView] = useState<ViewId>(initialView)
  const [locale, setLocale] = useState<UILocale>(initialLocale)
  const [target, setTarget] = useState(initialTarget)
  const [i18n] = useState(() => createI18n({ lng: initialLocale }))

  const changeLocale = (next: UILocale): void => {
    setLocale(next)
    void i18n.changeLanguage(next)
  }

  return (
    <I18nextProvider i18n={i18n}>
      <main inert={open}>
        <p>background</p>
      </main>
      <footer inert={open}>footer</footer>
      <button
        ref={triggerRef}
        type="button"
        aria-label="trigger"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        trigger
      </button>
      <MobileNavDrawer
        open={open}
        view={view}
        onViewChange={(next) => {
          setView(next)
          setOpen(false)
        }}
        onClose={() => setOpen(false)}
        uiLocale={locale}
        onUiLocaleChange={changeLocale}
        triggerRef={triggerRef}
        targetLanguage={target}
        targetOptions={TARGET_OPTIONS}
        onTargetLanguageChange={(code) => {
          setTarget(code)
          onTargetChange(code)
        }}
        sync={sync}
        connecting={connecting}
        onConnectDrive={onConnectDrive}
        onDisconnectDrive={onDisconnectDrive}
      />
      <output data-testid="view">{view}</output>
    </I18nextProvider>
  )
}

describe('MobileNavDrawer', () => {
  it('is closed by default and exposes no navigation list', () => {
    render(<Harness />)
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.queryByText('Today’s Session')).toBeNull()
  })

  it('opens into a named dialog, moves focus, and exposes the expanded trigger', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'trigger' }))

    const dialog = screen.getByRole('dialog', { name: 'Go to' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    await waitFor(() => {
      expect(within(dialog).getByRole('button', { name: 'Today’s Session' })).toHaveFocus()
    })
    expect(screen.getByRole('button', { name: 'trigger' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(screen.getByText('background').closest('main')).toHaveAttribute('inert')
  })

  it('contains four destinations plus a separate interface-language selector', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'trigger' }))
    const dialog = screen.getByRole('dialog')

    for (const name of ['Today’s Session', 'Voice Bridge', 'Second Brain & Anki', 'Settings']) {
      expect(within(dialog).getByRole('button', { name })).toBeInTheDocument()
    }
    expect(within(dialog).getByLabelText('Interface language')).toBeInTheDocument()
    expect(within(dialog).getByRole('option', { name: 'Spanish' })).toBeInTheDocument()
    expect(within(dialog).getByRole('option', { name: 'English' })).toBeInTheDocument()
  })

  it('closes on Escape and returns focus to the trigger', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'trigger' }))
    await user.keyboard('{Escape}')

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: 'trigger' })).toHaveFocus()
  })

  it('closes on an outside click without changing the destination', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'trigger' }))
    const backdrop = document.querySelector('[data-drawer-backdrop]')
    expect(backdrop).not.toBeNull()
    await user.click(backdrop as HTMLElement)

    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByTestId('view')).toHaveTextContent('today')
    expect(screen.getByRole('button', { name: 'trigger' })).toHaveFocus()
  })

  it('chooses a destination, marks it current, closes, and returns focus', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'trigger' }))
    await user.click(screen.getByRole('button', { name: 'Voice Bridge' }))

    expect(screen.getByTestId('view')).toHaveTextContent('voice')
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(screen.getByRole('button', { name: 'trigger' })).toHaveFocus()

    await user.click(screen.getByRole('button', { name: 'trigger' }))
    expect(screen.getByRole('button', { name: 'Voice Bridge' })).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('keeps the drawer open when the interface language changes and retains focus', async () => {
    const user = userEvent.setup()
    render(<Harness initialLocale="en" />)
    await user.click(screen.getByRole('button', { name: 'trigger' }))
    const selector = screen.getByLabelText('Interface language')

    await user.selectOptions(selector, 'es')

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(selector).toHaveFocus()
    expect(screen.getByRole('button', { name: 'Sesión de hoy' })).toBeInTheDocument()
    expect(screen.getByLabelText('Idioma de la interfaz')).toBeInTheDocument()
  })

  it('traps Tab inside the drawer and the trigger', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'trigger' }))
    const dialog = screen.getByRole('dialog')
    const trigger = screen.getByRole('button', { name: 'trigger' })

    for (let index = 0; index < 12; index += 1) {
      await user.tab()
      const active = document.activeElement as HTMLElement | null
      expect(active === trigger || dialog.contains(active)).toBe(true)
    }
  })
})

describe('MobileNavDrawer language and Drive controls', () => {
  it('hosts the target picker, interface language and Drive connection', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'trigger' }))
    const dialog = screen.getByRole('dialog')

    expect(within(dialog).getByLabelText('Language you\'re learning')).toBeInTheDocument()
    expect(within(dialog).getByLabelText('Interface language')).toBeInTheDocument()
    expect(
      within(dialog).getByRole('button', { name: 'Connect Drive' }),
    ).toBeInTheDocument()
  })

  it('changes the target language from the drawer, including a custom code', async () => {
    const user = userEvent.setup()
    const onTargetChange = vi.fn()
    render(<Harness onTargetChange={onTargetChange} />)
    await user.click(screen.getByRole('button', { name: 'trigger' }))
    const dialog = screen.getByRole('dialog')

    await user.selectOptions(within(dialog).getByLabelText('Language you\'re learning'), 'en-US')
    expect(onTargetChange).toHaveBeenCalledWith('en-US')

    await user.selectOptions(within(dialog).getByLabelText('Language you\'re learning'), '__custom__')
    await user.type(within(dialog).getByPlaceholderText('e.g. pt-BR'), 'pt-BR')
    await user.click(within(dialog).getByRole('button', { name: 'Apply' }))
    expect(onTargetChange).toHaveBeenCalledWith('pt-BR')
  })

  it('offers Disconnect when Drive is connected', async () => {
    const user = userEvent.setup()
    const onDisconnectDrive = vi.fn()
    render(
      <Harness
        sync={syncModel({
          state: 'saved',
          statusKey: 'drive.status.saved',
          canConnect: false,
        })}
        onDisconnectDrive={onDisconnectDrive}
      />,
    )
    await user.click(screen.getByRole('button', { name: 'trigger' }))
    const dialog = screen.getByRole('dialog')

    await user.click(within(dialog).getByRole('button', { name: 'Disconnect Drive' }))
    expect(onDisconnectDrive).toHaveBeenCalledTimes(1)
  })

  it('connects Drive from the drawer', async () => {
    const user = userEvent.setup()
    const onConnectDrive = vi.fn()
    render(<Harness onConnectDrive={onConnectDrive} />)
    await user.click(screen.getByRole('button', { name: 'trigger' }))
    const dialog = screen.getByRole('dialog')

    await user.click(within(dialog).getByRole('button', { name: 'Connect Drive' }))
    expect(onConnectDrive).toHaveBeenCalledTimes(1)
  })
})
