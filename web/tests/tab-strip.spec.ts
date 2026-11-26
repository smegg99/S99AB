// web/tests/tab-strip.spec.ts
import { reactive } from 'vue'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { mount, type VueWrapper } from '@vue/test-utils'
import TabStrip from '../src/components/tabs/TabStrip.vue'
import type { WorkspaceTab } from '../src/composables/tabs/useTabs'
import { vuetifyWith } from './mount'

const titles: Record<string, string> = { home: 'Home', one: 'Lessons' }
const titleOf = (tab: WorkspaceTab) => titles[tab.id] ?? ''

const vuetify = vuetifyWith({ defaults: { VTooltip: { openDelay: 0, closeDelay: 0, transition: false } } })
// Happy DOM has no visual viewport; Vuetify supports the browser's null case.
beforeAll(() => {
  vi.stubGlobal('visualViewport', null)
})
afterAll(() => {
  vi.unstubAllGlobals()
})
const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach(wrapper => wrapper.unmount())
})

function render(moving: boolean, native?: unknown) {
  const ws = reactive({
    tabs: [{ id: 'home', pinned: true }, { id: 'one', moving }] as WorkspaceTab[],
    activeId: 'one',
    move: vi.fn(),
    activate: vi.fn(),
    close: vi.fn(),
  })
  const wrapper = mount(TabStrip, {
    props: {
      workspace: ws,
      titleOf,
      iconOf: () => 'mdi-file-outline',
      tintOf: () => undefined,
      tabsLabel: 'Tabs',
      closeLabel: (tab: WorkspaceTab) => `Close ${titleOf(tab)}`,
      movingReason: 'Moving tab',
      tabMenu: () => [],
      stripMenu: () => [],
      native: native as never,
    },
    attachTo: document.body,
    global: { plugins: [vuetify] },
  })
  mounted.push(wrapper as VueWrapper)
  return { wrapper, ws, tab: wrapper.get('#tab-one'), host: wrapper.get('#tab-one .s99ab-disabled-hint'), cross: wrapper.get('#tab-one .tab__close') }
}

describe('tab strip close', () => {
  it('keeps a moving tab and explains its disabled cross', async () => {
    const { ws, tab, host, cross } = render(true)
    expect(cross.attributes('disabled')).toBeDefined()
    expect(host.attributes('tabindex')).toBe('0')
    expect(host.attributes('aria-label')).toBe('Close Lessons')
    await host.trigger('click')
    await cross.trigger('click')
    await tab.trigger('auxclick', { button: 1 })
    await tab.trigger('keydown', { key: 'Delete' })
    expect(ws.close).not.toHaveBeenCalled()
    expect(ws.activate).not.toHaveBeenCalled()
    await tab.trigger('mouseenter')
    await host.trigger('mouseenter')
    await vi.waitFor(() => expect(document.querySelector('.v-tooltip.v-overlay--active')?.textContent).toBe('Moving tab'))
    expect(document.querySelectorAll('.v-tooltip.v-overlay--active')).toHaveLength(1)
  })

  it('closes a tab that stays from its cross, the middle button and Delete', async () => {
    const { ws, tab, host, cross } = render(false)
    expect(cross.attributes('disabled')).toBeUndefined()
    expect(host.attributes('tabindex')).toBeUndefined()
    await cross.trigger('click')
    await tab.trigger('auxclick', { button: 1 })
    await tab.trigger('keydown', { key: 'Delete' })
    expect(ws.close).toHaveBeenCalledTimes(3)
    expect(ws.close).toHaveBeenCalledWith('one')
    expect(ws.activate).not.toHaveBeenCalled()
  })
})

describe('tab strip keys', () => {
  // The incoming gap of a drag from another window sits in the strip but is no tab.
  it('steps between workspace tabs while another window\'s tab hovers', async () => {
    const native = {
      incoming: { slot: 0 }, dragging: '', closing: false, track: null,
      allowed: () => true, beginDrag: async () => false, cancelDrag: () => {},
      image: () => {}, tearOff: () => {}, strip: () => {},
    }
    const { ws, tab } = render(false, native)
    await tab.trigger('keydown', { key: 'ArrowLeft' })
    expect(ws.activate).toHaveBeenLastCalledWith('home')
  })
})

describe('tab strip names', () => {
  // The cross sits inside the tab; without its own name the tab would read "Lessons Close Lessons".
  it('names each tab by its title alone', () => {
    const { wrapper } = render(false)
    expect(wrapper.get('#tab-one').attributes('aria-label')).toBe('Lessons')
    expect(wrapper.get('#tab-home').attributes('aria-label')).toBe('Home')
  })
})

describe('tab strip picks', () => {
  function renderPicks(picked: string[] = [], activeId = 'one') {
    const ws = reactive({
      tabs: [{ id: 'home', pinned: true }, { id: 'one' }, { id: 'two' }, { id: 'three' }, { id: 'four' }] as WorkspaceTab[],
      activeId,
      move: vi.fn(),
      activate: vi.fn(),
      close: vi.fn(),
    })
    const wrapper = mount(TabStrip, {
      props: {
        workspace: ws,
        titleOf: (tab: WorkspaceTab) => tab.id,
        iconOf: () => 'mdi-file-outline',
        tintOf: () => undefined,
        tabsLabel: 'Tabs',
        closeLabel: (tab: WorkspaceTab) => `Close ${tab.id}`,
        movingReason: 'Moving tab',
        tabMenu: () => [],
        stripMenu: () => [],
        picked,
      },
      attrs: { 'onUpdate:picked': (value: string[]) => wrapper.setProps({ picked: value }) },
      attachTo: document.body,
      global: { plugins: [vuetify] },
    })
    mounted.push(wrapper as VueWrapper)
    return { wrapper, ws }
  }
  const last = (wrapper: VueWrapper) => wrapper.emitted('update:picked')?.at(-1)?.[0]

  it('ctrl+click toggles picks and keeps the front tab', async () => {
    const { wrapper, ws } = renderPicks()
    await wrapper.get('#tab-three').trigger('click', { ctrlKey: true })
    expect(last(wrapper as VueWrapper)).toEqual(['one', 'three'])
    await wrapper.get('#tab-two').trigger('click', { metaKey: true })
    expect(last(wrapper as VueWrapper)).toEqual(['one', 'three', 'two'])
    await wrapper.get('#tab-three').trigger('click', { ctrlKey: true })
    expect(last(wrapper as VueWrapper)).toEqual(['one', 'two'])
    expect(wrapper.get('#tab-one').classes()).toContain('tab--picked')
    expect(wrapper.get('#tab-three').classes()).not.toContain('tab--picked')
    expect(ws.activate).not.toHaveBeenCalled()
  })

  it('the front tab joins the first ctrl pick', async () => {
    const { wrapper } = renderPicks()
    await wrapper.get('#tab-two').trigger('click', { ctrlKey: true })
    expect(last(wrapper as VueWrapper)).toEqual(['one', 'two'])
    const pinned = renderPicks([], 'home')
    await pinned.wrapper.get('#tab-two').trigger('click', { ctrlKey: true })
    expect(last(pinned.wrapper as VueWrapper)).toEqual(['two'])
  })

  it('shift+click picks the range from the front tab', async () => {
    const { wrapper, ws } = renderPicks([], 'two')
    await wrapper.get('#tab-four').trigger('click', { shiftKey: true })
    expect(last(wrapper as VueWrapper)).toEqual(['two', 'three', 'four'])
    await wrapper.get('#tab-one').trigger('click', { shiftKey: true })
    expect(last(wrapper as VueWrapper)).toEqual(['one', 'two'])
    expect(ws.activate).not.toHaveBeenCalled()
  })

  it('a plain click clears the picks', async () => {
    const { wrapper, ws } = renderPicks(['one', 'two'])
    await wrapper.get('#tab-four').trigger('click')
    expect(last(wrapper as VueWrapper)).toEqual([])
    expect(ws.activate).toHaveBeenCalledWith('four')
  })

  it('pinned tabs are never picked', async () => {
    const { wrapper, ws } = renderPicks([], 'two')
    await wrapper.get('#tab-home').trigger('click', { ctrlKey: true })
    expect(wrapper.emitted('update:picked')).toBeUndefined()
    await wrapper.get('#tab-home').trigger('click', { shiftKey: true })
    expect(last(wrapper as VueWrapper)).toEqual(['one', 'two'])
    expect(ws.activate).not.toHaveBeenCalled()
  })
})
