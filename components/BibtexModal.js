import { Button, Modal, Typography } from 'antd'
import { useEffect, useRef, useState } from 'react'

const BibtexModal = () => {
  const [open, setOpen] = useState(false)
  const [bibtexContent, setBibtexContent] = useState(null)
  const bibTexContentRef = useRef(null)

  useEffect(() => {
    window.showBibtexModal = (bibtex) => {
      setBibtexContent(bibtex)
      setOpen(true)
    }
  }, [])

  return (
    <Modal
      open={open}
      title="BibTeX Record"
      centered
      zIndex={1080}
      onCancel={() => setOpen(false)}
      footer={<Button onClick={() => setOpen(false)}>Done</Button>}
      mousePosition={{ x: 0, y: 0 }}
    >
      <Typography>
        <pre
          ref={bibTexContentRef}
          style={{ fontSize: '0.75rem' }}
          onClick={() => window.getSelection().selectAllChildren(bibTexContentRef.current)}
        >
          {bibtexContent}
        </pre>
        <Typography.Text type="secondary" italic>
          Click anywhere on the box above to highlight complete record
        </Typography.Text>
      </Typography>
    </Modal>
  )
}

export default BibtexModal
