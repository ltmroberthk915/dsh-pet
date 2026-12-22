// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { PlaybackSettings } from './PlaybackSettings.tsx'
import type { DesktopStatus } from '../desktop-status.ts'
import { t } from './locales.ts'

afterEach(() => { cleanup(); vi.unstubAllGlobals(); vi.useRealTimers() })

function mockHost(desktop?: DesktopStatus, tokensPerSecond = 264) {
  let snapshot = { pet: { id: 'whale-girl-refined', displayName: '鲸鱼娘' },
    desktop,
    display: { animationMode: 'tick', animationFps: 20, animationTickSlope: 0.1, animationTickIntercept: 4, desktopEnabled: true },
    performance: { tokensPerSecond } }
  const writes: unknown[] = []
  vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
    if (_url === '/api/pet/pets?summary=1') return { ok: true, json: async () => [snapshot.pet, { id: 'gemini', displayName: 'Gemini' }] }
    if (!init?.body) return { ok: true, json: async () => snapshot }
    const patch = JSON.parse(String(init.body))
    writes.push(patch)
    if (_url === '/api/pet/set-pet') return { ok: true, json: async () => ({ ok: true, petId: patch.petId }) }
    snapshot = { ...snapshot, display: { ...snapshot.display, ...patch } }
    return { ok: true, json: async () => ({ ok: true, display: snapshot.display }) }
  }))
  return { writes, switchPet: () => { snapshot = { ...snapshot, pet: { id: 'whale-girl', displayName: '另一形象' },
    display: { ...snapshot.display, animationTickSlope: 0.3, animationTickIntercept: 2 } } } }
}

describe('Tick settings', () => {
  it('serializes edits during a slow save and persists the latest switches without a save button', async () => {
    const host = mockHost()
    const fetchNow = fetch
    let release: (() => void) | undefined
    let first = true
    const bodies: any[] = []
    vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.body) {
        bodies.push(JSON.parse(String(init.body)))
        if (first) { first = false; await new Promise<void>(resolve => { release = resolve }) }
      }
      return fetchNow(url, init)
    }))
    render(<PlaybackSettings />)
    await screen.findByLabelText('斜率 k')
    expect(screen.queryByText('保存动画设置')).toBeNull()
    fireEvent.click(screen.getByLabelText('多宠物模式'))
    await screen.findByText('正在自动保存…')
    await vi.waitFor(() => expect(bodies).toHaveLength(1))
    fireEvent.click(screen.getByLabelText('多宠物模式'))
    fireEvent.click(screen.getByLabelText('悬停展开看板'))
    expect(bodies).toHaveLength(1)
    await act(async () => release?.())
    await screen.findByText('已保存')
    expect(bodies).toHaveLength(2)
    expect(host.writes.at(-1)).toMatchObject({ multiPetEnabled: false, hoverPanelEnabled: true })
  })
  it('persists bubble-only mode across remounts and lets the user restore the image', async () => {
    const host = mockHost()
    const view = render(<PlaybackSettings />)
    await screen.findByLabelText('斜率 k')
    const checkbox = screen.getByLabelText('仅显示状态气泡（无宠物图）') as HTMLInputElement
    expect(checkbox.checked).toBe(false)
    fireEvent.click(checkbox)
    await screen.findByText('已保存')
    expect(host.writes.at(-1)).toMatchObject({ bubbleOnly: true })
    view.unmount()
    render(<PlaybackSettings />)
    await screen.findByLabelText('斜率 k')
    const restored = screen.getByLabelText('仅显示状态气泡（无宠物图）') as HTMLInputElement
    expect(restored.checked).toBe(true)
    fireEvent.click(restored)
    await screen.findByText('已保存')
    expect(host.writes.at(-1)).toMatchObject({ bubbleOnly: false })
  })
  it('adjusts bubble-only size, rejects invalid drafts and restores the saved size', async () => {
    const host = mockHost()
    const view = render(<PlaybackSettings />)
    await screen.findByLabelText('斜率 k')
    fireEvent.click(screen.getByLabelText('仅显示状态气泡（无宠物图）'))
    await screen.findByText('已保存')
    for (const value of ['', '0.45', '2.05', '1.23']) {
      const count = host.writes.length
      fireEvent.change(screen.getByLabelText('气泡大小倍率'), { target: { value } })
      expect(screen.getByRole('alert')).toBeTruthy()
      await act(async () => { await new Promise(resolve => setTimeout(resolve, 10)) })
      expect(host.writes).toHaveLength(count)
    }
    fireEvent.change(screen.getByLabelText('气泡大小倍率'), { target: { value: '1.75' } })
    await screen.findByText('已保存')
    expect(host.writes.at(-1)).toMatchObject({ bubbleOnly: true, bubbleScale: 1.75 })
    view.unmount()
    render(<PlaybackSettings />)
    const input = await screen.findByLabelText('气泡大小倍率') as HTMLInputElement
    expect(input.value).toBe('1.75')
    fireEvent.click(screen.getByLabelText('悬停展开看板'))
    await screen.findByText('已保存')
    expect(host.writes.at(-1)).not.toHaveProperty('bubbleScale')
  })
  it('previews uncapped running and saves an independent other-action rate across remounts', async () => {
    const host = mockHost(undefined, 293)
    const view = render(<PlaybackSettings />)
    await screen.findByLabelText('斜率 k')
    // This case is about the running cap being independent of the guard, so
    // turn the guard off first; otherwise the 60 FPS ceiling clamps the preview.
    fireEvent.click(screen.getByLabelText('帧率护栏'))
    fireEvent.change(screen.getByLabelText('斜率 k'), { target: { value: '1' } })
    fireEvent.change(screen.getByLabelText('截距 b'), { target: { value: '1' } })
    expect(screen.getByText('预览：293 tok/s → 294.0 FPS')).toBeTruthy()
    fireEvent.click(screen.getByLabelText('限制左右跑动帧率'))
    fireEvent.change(screen.getByLabelText('左右跑动最高 FPS'), { target: { value: '30' } })
    fireEvent.click(screen.getByLabelText('自设其他动作速率'))
    fireEvent.change(screen.getByLabelText('其他动作 FPS'), { target: { value: '144' } })
    expect(screen.getByText('预览：293 tok/s → 30.0 FPS')).toBeTruthy()
    await screen.findByText('已保存')
    expect(host.writes.at(-1)).toMatchObject({ animationRunFpsLimit: 30, animationActionFps: 144 })
    view.unmount()
    render(<PlaybackSettings />)
    expect((await screen.findByLabelText('其他动作 FPS') as HTMLInputElement).value).toBe('144')
    expect((screen.getByLabelText('左右跑动最高 FPS') as HTMLInputElement).value).toBe('30')
    fireEvent.click(screen.getByLabelText('限制左右跑动帧率'))
    expect(screen.getByText('预览：293 tok/s → 294.0 FPS')).toBeTruthy()
    await screen.findByText('已保存')
    expect(host.writes.at(-1)).toMatchObject({ animationRunFpsLimit: 0, animationActionFps: 144 })
  })
  it('recovers from an installation gap, distinguishes authorization errors, and blocks stale writes', async () => {
    vi.useFakeTimers()
    let status = 404
    let writes = 0
    const state = { pet: { id: 'whale-girl-refined', displayName: '鲸鱼娘' }, display: { animationMode: 'tick', animationFps: 8, animationTickSlope: 0.02, animationTickIntercept: 4 } }
    vi.stubGlobal('fetch', vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.body) writes++
      return { ok: status === 200, status, json: async () => state }
    }))
    render(<PlaybackSettings />)
    await act(async () => { await vi.advanceTimersByTimeAsync(8000) })
    expect(screen.getByText(t('settings.serviceUnavailable'))).toBeTruthy()
    expect(screen.getByLabelText('动画 FPS').closest('fieldset')?.disabled).toBe(true)
    status = 200
    await act(async () => { await vi.advanceTimersByTimeAsync(2000) })
    expect(screen.queryByText(t('settings.serviceUnavailable'))).toBeNull()
    fireEvent.change(screen.getByLabelText('斜率 k'), { target: { value: '0.15' } })
    status = 401
    await act(async () => { await vi.advanceTimersByTimeAsync(2000) })
    expect(screen.getByText(t('settings.serviceAuthorization'))).toBeTruthy()
    expect(writes).toBe(1)
    status = 200
    await act(async () => { await vi.advanceTimersByTimeAsync(2000) })
    expect(screen.queryByText(t('settings.serviceAuthorization'))).toBeNull()
    expect((screen.getByLabelText('斜率 k') as HTMLInputElement).value).toBe('0.15')
    expect((screen.getByLabelText('动画 FPS') as HTMLInputElement).disabled).toBe(false)
  })
  it('shows the automatically started window version without asking for a patch', async () => {
    mockHost({ supported: true, state: 'ready', active: true, version: '1.2.0' })
    render(<PlaybackSettings />)
    expect(await screen.findByText('独立窗口已运行 · 1.2.0')).toBeTruthy()
    expect(screen.queryByText(/安装与回滚说明/)).toBeNull()
    expect(screen.getByText('宠物窗口归位')).toBeTruthy()
  })
  it('offers retry for a failed automatic startup', async () => {
    mockHost({ supported: true, state: 'error', active: false, version: '1.2.0', message: '磁盘空间不足' })
    render(<PlaybackSettings />)
    fireEvent.click(await screen.findByText('重试独立窗口'))
    await screen.findByText('正在重新准备独立窗口…')
    expect(fetch).toHaveBeenCalledWith('/api/pet/desktop/retry', expect.objectContaining({ method: 'POST', body: '{}' }))
  })
  it('saves the multi-pet switch together with the existing linear settings', async () => {
    const host = mockHost()
    render(<PlaybackSettings />)
    const checkbox = await screen.findByLabelText('多宠物模式') as HTMLInputElement
    expect(checkbox.checked).toBe(false)
    fireEvent.click(checkbox)
    expect(checkbox.checked).toBe(true)
    await screen.findByText('已保存')
    expect(host.writes).toEqual([expect.objectContaining({ multiPetEnabled: true, hoverPanelEnabled: false, animationTickSlope: 0.1, animationTickIntercept: 4 })])
  })
  it('lets the user turn hover panels on and back off', async () => {
    const host = mockHost()
    render(<PlaybackSettings />)
    await screen.findByLabelText('斜率 k')
    const checkbox = screen.getByLabelText('悬停展开看板') as HTMLInputElement
    expect(checkbox.checked).toBe(false)
    fireEvent.click(checkbox)
    await screen.findByText('已保存')
    expect(host.writes.at(-1)).toMatchObject({ hoverPanelEnabled: true })
    fireEvent.click(checkbox)
    await screen.findByText('已保存')
    expect(host.writes.at(-1)).toMatchObject({ hoverPanelEnabled: false })
  })
  it('previews and saves both parameters against the actual footer rate', async () => {
    const host = mockHost()
    render(<PlaybackSettings />)
    expect(await screen.findByText('预览：264 tok/s → 30.4 FPS')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('斜率 k'), { target: { value: '0.2' } })
    fireEvent.change(screen.getByLabelText('截距 b'), { target: { value: '5' } })
    expect(screen.getByText('预览：264 tok/s → 57.8 FPS')).toBeTruthy()
    await screen.findByText('已保存')
    expect(host.writes).toEqual([{ petId: 'whale-girl-refined', animationMode: 'tick', animationFps: 20, animationRunFpsLimit: 0, animationActionFps: 0,
      animationRunFpsCeiling: 60, animationRunFpsFloor: 8, perSessionModels: false, companionMode: false,
      desktopEnabled: true, multiPetEnabled: false, bubbleOnly: false, hoverPanelEnabled: false, animationTickSlope: 0.2, animationTickIntercept: 5 }])
  })

  it('blocks a nonpositive slope and displays output limits in the preview', async () => {
    const host = mockHost()
    render(<PlaybackSettings />)
    await screen.findByLabelText('斜率 k')
    fireEvent.change(screen.getByLabelText('斜率 k'), { target: { value: '0' } })
    expect(screen.queryByText('保存动画设置')).toBeNull()
    expect(screen.getByRole('alert')).toBeTruthy()
    expect(host.writes).toEqual([])
    // The guard is on by default, so an unclamped number here would mean the
    // ceiling is not reaching the preview at all.
    fireEvent.change(screen.getByLabelText('斜率 k'), { target: { value: '1' } })
    expect(screen.getByText('预览：264 tok/s → 60.0 FPS')).toBeTruthy()
    fireEvent.click(screen.getByLabelText('帧率护栏'))
    expect(screen.getByText('预览：264 tok/s → 268.0 FPS')).toBeTruthy()
    fireEvent.change(screen.getByLabelText('动画 FPS'), { target: { value: '0' } })
    expect(screen.getByText('帧率需为不小于 1 的有效数字；当前输入尚未提交保存。')).toBeTruthy()
    expect(screen.queryByText('保存动画设置')).toBeNull()
  })

  it('keeps a draft during polling and loads separate values on a character change', async () => {
    const host = mockHost()
    vi.useFakeTimers()
    render(<PlaybackSettings />)
    await act(async () => { await Promise.resolve() })
    fireEvent.change(screen.getByLabelText('斜率 k'), { target: { value: '0.25' } })
    await act(async () => { await vi.advanceTimersByTimeAsync(2000) })
    expect((screen.getByLabelText('斜率 k') as HTMLInputElement).value).toBe('0.25')
    host.switchPet()
    await act(async () => { await vi.advanceTimersByTimeAsync(2000) })
    expect((screen.getByLabelText('斜率 k') as HTMLInputElement).value).toBe('0.3')
    expect((screen.getByLabelText('截距 b') as HTMLInputElement).value).toBe('2')
  })

  it('defaults the frame guard on even when the host never reports it', async () => {
    // mockHost's display carries no animationRunFpsCeiling/Floor. An absent
    // field is "this host predates the guard", not "the user turned it off" —
    // treating it as off would make the next unrelated edit persist 0/0.
    const host = mockHost()
    render(<PlaybackSettings />)
    await screen.findByLabelText('斜率 k')
    expect((screen.getByLabelText('帧率护栏') as HTMLInputElement).checked).toBe(true)
    expect((screen.getByLabelText('帧率上限') as HTMLInputElement).value).toBe('60')
    expect((screen.getByLabelText('帧率下限') as HTMLInputElement).value).toBe('8')
    fireEvent.change(screen.getByLabelText('斜率 k'), { target: { value: '0.2' } })
    await screen.findByText('已保存')
    expect(host.writes.at(-1)).toMatchObject({ animationRunFpsCeiling: 60, animationRunFpsFloor: 8 })
  })

  it('writes zeros when the guard is switched off', async () => {
    const host = mockHost()
    render(<PlaybackSettings />)
    await screen.findByLabelText('斜率 k')
    fireEvent.click(screen.getByLabelText('帧率护栏'))
    expect(screen.queryByLabelText('帧率上限')).toBeNull()
    fireEvent.change(screen.getByLabelText('斜率 k'), { target: { value: '0.2' } })
    await screen.findByText('已保存')
    expect(host.writes.at(-1)).toMatchObject({ animationRunFpsCeiling: 0, animationRunFpsFloor: 0 })
  })

  it('keeps a manual selection unless model matching is explicitly enabled', async () => {
    const host = mockHost()
    render(<PlaybackSettings />)
    await screen.findByLabelText('斜率 k')
    const toggle = screen.getByLabelText('按模型自动换形象') as HTMLInputElement
    expect(toggle.checked).toBe(false)
    fireEvent.click(toggle)
    await screen.findByText('已保存')
    expect(host.writes.at(-1)).toMatchObject({ perSessionModels: true })
  })

  it('only offers the fallback picker once per-model pets are off', async () => {
    const host = mockHost()
    render(<PlaybackSettings />)
    await screen.findByLabelText('斜率 k')
    fireEvent.click(screen.getByLabelText('按模型自动换形象'))
    expect(screen.queryByLabelText('统一使用的形象')).toBeNull()
    fireEvent.click(screen.getByLabelText('按模型自动换形象'))
    const picker = await screen.findByLabelText('统一使用的形象') as HTMLSelectElement
    await screen.findByRole('option', { name: 'Gemini' })
    // Falls back to the current selection until the registry list arrives.
    expect(picker.value).toBe('whale-girl-refined')
    fireEvent.change(picker, { target: { value: 'gemini' } })
    await screen.findByText('已保存')
    // The choice is persisted through the same endpoint the pet card uses, not
    // through the display config blob.
    const setPet = (fetch as any).mock.calls.map((c: any[]) => c[0]).filter((url: string) => url.includes('set-pet'))
    expect(setPet.length).toBeGreaterThan(0)
  })
})
