import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Violation } from '../types/api'
import { ToastProvider } from './ToastProvider'
import { ViolationDialog } from './ViolationDialog'

const updateViolation = vi.fn()

vi.mock('../lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../lib/api')>()
  return {
    ...actual,
    api: {
      ...actual.api,
      updateViolation: (...args: unknown[]) => updateViolation(...args),
      assetUrl: (path: string) => `http://api${path}`,
    },
  }
})

const violation: Violation = {
  id: 5,
  camera_id: 'c1',
  camera_name: 'Simpang Lima',
  track_id: 42,
  conf: 0.91,
  created_at: '2026-12-13T02:00:00Z',
  status: 'baru',
  plate: null,
  note: null,
  snapshot_url: '/snapshots/5.jpg',
  evidence_url: '/snapshots/5_crop.jpg',
}

function setup(onUpdated = vi.fn(), onClose = vi.fn()) {
  render(
    <ToastProvider>
      <ViolationDialog violation={violation} onClose={onClose} onUpdated={onUpdated} />
    </ToastProvider>,
  )
  return { onUpdated, onClose, user: userEvent.setup() }
}

describe('ViolationDialog', () => {
  beforeEach(() => {
    updateViolation.mockReset()
  })

  it('shows the evidence crop and the full snapshot', () => {
    setup()
    expect(screen.getByAltText(/Potongan bukti/)).toHaveAttribute('src', 'http://api/snapshots/5_crop.jpg')
    expect(screen.getByAltText(/Frame lengkap/)).toHaveAttribute('src', 'http://api/snapshots/5.jpg')
    expect(screen.getByText('Menunggu verifikasi')).toBeInTheDocument()
  })

  it('requires a plate number before approving', async () => {
    const { user } = setup()
    await user.click(screen.getByRole('button', { name: 'Sah (tilang)' }))
    expect(updateViolation).not.toHaveBeenCalled()
    expect(screen.getByText(/Nomor polisi wajib diisi/)).toBeInTheDocument()
    expect(screen.getByLabelText('Nomor polisi')).toHaveFocus()
  })

  it('uppercases the plate and approves the ticket', async () => {
    const updated = { ...violation, status: 'valid' as const, plate: 'B 1234 XYZ', note: 'boncengan' }
    updateViolation.mockResolvedValue(updated)
    const { user, onUpdated, onClose } = setup()
    await user.type(screen.getByLabelText('Nomor polisi'), 'b1234xyz')
    expect(screen.getByLabelText('Nomor polisi')).toHaveValue('B1234XYZ')
    await user.type(screen.getByLabelText('Catatan petugas'), ' boncengan ')
    await user.click(screen.getByRole('button', { name: 'Sah (tilang)' }))
    await waitFor(() => expect(onUpdated).toHaveBeenCalledWith(updated))
    expect(updateViolation).toHaveBeenCalledWith(5, { status: 'valid', plate: 'B 1234 XYZ', note: 'boncengan' })
    expect(onClose).toHaveBeenCalled()
  })

  it('rejects a detection without needing a plate', async () => {
    updateViolation.mockResolvedValue({ ...violation, status: 'ditolak' })
    const { user, onUpdated } = setup()
    await user.click(screen.getByRole('button', { name: 'Tolak' }))
    await waitFor(() => expect(onUpdated).toHaveBeenCalled())
    expect(updateViolation).toHaveBeenCalledWith(5, { status: 'ditolak', plate: null, note: null })
  })

  it('shows the server error inline and keeps the dialog open', async () => {
    const { ApiError } = await import('../lib/api')
    updateViolation.mockRejectedValue(new ApiError(404, 'Pelanggaran tidak ditemukan'))
    const { user, onClose } = setup()
    await user.click(screen.getByRole('button', { name: 'Tolak' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('Pelanggaran tidak ditemukan')
    expect(onClose).not.toHaveBeenCalled()
  })
})
