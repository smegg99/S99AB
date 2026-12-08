// web/tests/dialog-card.spec.ts

import { h } from 'vue'
import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import DialogCard from '../src/components/overlay/DialogCard.vue'
import { vuetify } from './mount'

function render(slots: Record<string, () => unknown>) {
  return mount(DialogCard, {
    props: { title: 'Invoice' },
    slots: { default: () => h('p', 'body'), ...slots },
    global: { plugins: [vuetify] },
  })
}

describe('UiDialogCard', () => {
  // An empty slot leaves the head as it was: no row, no gap after the title.
  it('puts nothing after the title without #controls', () => {
    const wrapper = render({ actions: () => h('button', 'Close') })

    expect(wrapper.find('.panel__head .panel__actions').exists()).toBe(false)
  })

  it('puts #controls at the end of the title row, as a control row', () => {
    const wrapper = render({ controls: () => h('button', { 'aria-label': 'Close' }) })
    const head = wrapper.find('.panel__head')
    const row = head.find('.panel__actions')

    expect(row.classes()).toContain('s99ab-controls')
    expect(row.find('button').attributes('aria-label')).toBe('Close')
    expect(head.element.lastElementChild).toBe(row.element)
    expect(wrapper.find('.s99ab-dialog__actions').exists()).toBe(false)
  })

  it('keeps #actions in the foot when #controls fill the head', () => {
    const wrapper = render({
      controls: () => h('button', { 'aria-label': 'Close' }),
      actions: () => h('button', 'Save'),
    })

    expect(wrapper.find('.panel__head').text()).not.toContain('Save')
    expect(wrapper.find('.s99ab-dialog__actions').text()).toBe('Save')
  })
})
