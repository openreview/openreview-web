import DOMPurify from 'dompurify'
import setupDOMPurify from '../lib/dompurify-config'

jest.mock('nanoid', () => ({ nanoid: () => 'some id' }))

setupDOMPurify()

describe('DOMPurify config', () => {
  test('passes through allowed html tags', () => {
    const clean = DOMPurify.sanitize('<strong>bold</strong> <em>italic</em>')
    expect(clean).toContain('<strong>bold</strong>')
    expect(clean).toContain('<em>italic</em>')
  })

  test('strips inline styles', () => {
    const clean = DOMPurify.sanitize(
      '<div style="position:fixed;inset:0;z-index:9999">x</div>'
    )
    expect(clean).not.toMatch(/style=/i)
    expect(clean).toContain('<div>x</div>')
  })

  test('keeps only allowed classes', () => {
    const clean = DOMPurify.sanitize(
      '<a class="modal-backdrop fade" data-toggle="modal" data-backdrop="false"></a>'
    )
    expect(clean).toBe('<a target=\"_blank\" rel=\"noopener noreferrer\"></a>')
  })

  test('strips id and data attributes', () => {
    const clean = DOMPurify.sanitize(
      '<div id="some id" data-toggle="modal" data-target="#bibtex-modal">x</div>'
    )
    expect(clean).toBe('<div>x</div>')
  })

  test('strips attributes that are not in the allowed list', () => {
    expect(DOMPurify.sanitize('<img name="isMathJaxLoaded" src="/images/a.png">')).toBe(
      '<img src="/images/a.png">'
    )
    expect(
      DOMPurify.sanitize('<div aria-label="x" role="alert" tabindex="1" popover>x</div>')
    ).toBe('<div>x</div>')
  })

  test('keeps allowed attributes', () => {
    const html =
      '<ol start="3"><li>x</li></ol>' +
      '<table><tbody><tr><td align="center" colspan="2" rowspan="2">x</td></tr></tbody></table>' +
      '<img src="/images/a.png" alt="a" title="t" width="10" height="10">' +
      '<details open=""><summary>s</summary>x</details>'
    expect(DOMPurify.sanitize(html)).toBe(html)
  })
})
