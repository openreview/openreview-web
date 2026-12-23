import { Col, Flex, Row } from 'antd'
import Link from 'next/link'

import styles from './Footer.module.scss'

export default function Footer() {
  return (
    <footer>
      <Flex vertical>
        <div className={styles.sitemap}>
          <Flex justify="center">
            <Row gutter={[16, 8]} justify="center" className={styles.sitemapRow}>
              <Col xs={{ flex: 'none' }} md={6}>
                <div className={styles.linkGroup}>
                  <Link href="/about" className={styles.hideOnPhone}>
                    About OpenReview
                  </Link>
                  <Link
                    href={`/group?id=${process.env.SUPER_USER}/News&referrer=[Homepage](/)`}
                    className={styles.hideOnPhone}
                  >
                    News
                  </Link>
                  {/* <Link href="/donate">
                    <strong>Donate</strong>
                  </Link> */}
                </div>
              </Col>
              <Col xs={{ flex: 'none' }} md={6}>
                <div className={styles.linkGroup}>
                  <Link href="/venues">All Venues</Link>
                  <Link
                    href={`/group?id=${process.env.SUPER_USER}/Support`}
                    className={styles.hideOnPhone}
                  >
                    Hosting a Venue
                  </Link>
                </div>
              </Col>
              <Col xs={{ flex: 'none' }} md={6}>
                <div className={styles.linkGroup}>
                  <a href="https://docs.openreview.net/getting-started/frequently-asked-questions">
                    FAQ
                  </a>
                  <Link href="/contact">Contact</Link>
                </div>
              </Col>
              <Col xs={{ flex: 'none' }} md={6}>
                <div className={styles.linkGroup}>
                  <span>
                    <Link href="/legal/terms">Terms</Link>
                    {' / '}
                    <Link href="/legal/privacy">Privacy</Link>
                  </span>
                  <Link href="/legal/payments">Payments</Link>
                </div>
              </Col>
            </Row>
          </Flex>
        </div>

        <div className={styles.sponsor}>
          <Flex justify="center">
            <p className={styles.sponsorText}>
              <a href="/about" target="_blank" className={styles.sponsorLink}>
                OpenReview
              </a>{' '}
              is a long-term project to advance science through improved peer review with legal
              nonprofit status. We gratefully acknowledge the support of the{' '}
              <a href="/sponsors" target="_blank" className={styles.sponsorLink}>
                OpenReview Sponsors
              </a>
              . &copy; {new Date().getFullYear()} OpenReview
            </p>
          </Flex>
        </div>
      </Flex>
    </footer>
  )
}
