import DOMPurify from 'dompurify'
import { allowedHtmlTags } from './utils'

export default function setupDOMPurify() {
  DOMPurify.setConfig({
    ALLOWED_TAGS: allowedHtmlTags,
    ALLOWED_ATTR: [
      'href',
      'title',
      'src',
      'alt',
      'class',
      'align',
      'start',
      'colspan',
      'rowspan',
      'width',
      'height',
      'open',
    ],
    ALLOW_ARIA_ATTR: false,
    ALLOW_DATA_ATTR: false,
  })
  DOMPurify.addHook('afterSanitizeAttributes', (node) => {
    if (node.tagName === 'A') {
      node.setAttribute('target', '_blank')
      node.setAttribute('rel', 'noopener noreferrer')
    }

    if (node.classList?.length) {
      const classes = Array.from(node.classList).filter((name) =>
        [
          'icon',
          'dark',
          'text-center',
          'btn',
          'btn-primary',
          'btn-lg',
          'alert',
          'alert-warning',
        ].includes(name)
      )
      if (classes.length) {
        node.setAttribute('class', classes.join(' '))
      } else {
        node.removeAttribute('class')
      }
    }
  })
}
