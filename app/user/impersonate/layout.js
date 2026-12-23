'use client'

import { Typography } from 'antd'
import CommonLayout from '../../CommonLayout'

const { Title, Paragraph } = Typography

export default function Layout({ children }) {
  return (
    <CommonLayout>
      <div style={{ maxWidth: 600, margin: '0 auto', paddingInline: 15 }}>
        <Title level={2} style={{ marginTop: 0 }}>
          Impersonate User
        </Title>
        <Paragraph type="secondary">
          Enter the user&apos;s email address or username below.
        </Paragraph>
        {children}
      </div>
    </CommonLayout>
  )
}
