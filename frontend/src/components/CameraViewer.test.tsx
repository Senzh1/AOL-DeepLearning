import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Camera } from '../types/api'
import { CameraViewer } from './CameraViewer'

const camera: Camera = {
  id: 'cam-1',
  name: 'Simpang Lima',
  source: 'samples/a.mp4',
  running: true,
  level: 'pelanggaran',
  counts: { riders: 4, helm: 3, no_helm: 1 },
  total_violations: 9,
  fps: 12.5,
  last_frame_at: null,
}

describe('CameraViewer', () => {
  it('shows the large stream with the live level and counts', () => {
    render(<CameraViewer camera={camera} onClose={vi.fn()} />)
    expect(screen.getByRole('heading', { name: 'Simpang Lima' })).toBeInTheDocument()
    expect(screen.getByText('Pelanggaran')).toBeInTheDocument()
    expect(screen.getByAltText('Siaran langsung Simpang Lima')).toHaveAttribute('src', expect.stringContaining('/cameras/cam-1/stream'))
  })

  it('zooms in and out with the buttons and the keyboard', async () => {
    const user = userEvent.setup()
    render(<CameraViewer camera={camera} onClose={vi.fn()} />)
    const level = screen.getByLabelText('Tingkat perbesaran')
    expect(level).toHaveTextContent('100%')
    expect(screen.getByRole('button', { name: 'Perkecil' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Perbesar' }))
    expect(level).toHaveTextContent('125%')
    screen.getByRole('img', { name: /Siaran langsung Simpang Lima\. Gunakan/ }).focus()
    await user.keyboard('0')
    expect(level).toHaveTextContent('100%')
  })

  it('closes from the close button', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(<CameraViewer camera={camera} onClose={onClose} />)
    await user.click(screen.getByRole('button', { name: 'Tutup' }))
    expect(onClose).toHaveBeenCalled()
  })

  it('renders nothing inside the dialog when no camera is chosen', () => {
    render(<CameraViewer camera={null} onClose={vi.fn()} />)
    expect(screen.queryByRole('heading')).not.toBeInTheDocument()
  })
})
