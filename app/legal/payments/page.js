'use client'

import { Col, Row, Table, Typography } from 'antd'
import Link from 'next/link'

import styles from './Payments.module.scss'

const { Title, Paragraph, Text } = Typography

function Screenshot({ src, width, height, caption }) {
  const path = `/images/payments/${src}`
  return (
    <figure className={styles.screenshot}>
      <a href={path} target="_blank" rel="noopener noreferrer">
        <img src={path} width={width} height={height} alt={caption} />
      </a>
      <figcaption>{caption}</figcaption>
    </figure>
  )
}

export default function Page() {
  return (
    <Row>
      <Col xs={24} md={{ span: 20, offset: 2 }}>
        <Title>Submission Fees at OpenReview</Title>
        <Paragraph>
          OpenReview Foundation operates openreview.net, the online platform that research
          conferences and journals use to receive paper submissions and run their peer review
          processes. The submission fee is a payment for that service. It is charged once for
          each full paper submitted to a participating venue.
        </Paragraph>
        <Paragraph>
          The fee pays for handling the submission and running its peer review on OpenReview
          which includes platform hosting, security, user support, and development of the
          reviewing software. It is a charge for a service and is not a donation.
        </Paragraph>
        <Paragraph>
          The fee applies to full-paper submissions at participating venues. An abstract that
          is withdrawn before the venue's full-paper deadline is not charged. Reading papers
          and reviews on OpenReview, and serving as a reviewer, are free.
        </Paragraph>

        <Title level={5}>Pricing</Title>
        <Paragraph>
          The standard submission fee is US$20 per paper. A sliding scale waiver policy may be
          in effect depending on venue policies in order to reduce the fees charged to certain
          authors. The default waiver policy is shown in the table below.
        </Paragraph>
        <Table
          columns={[
            { title: 'Fee', dataIndex: 'fee' },
            { title: 'Amount (US dollars)', dataIndex: 'amount' },
            { title: 'Applies when', dataIndex: 'appliesWhen' },
          ]}
          dataSource={[
            {
              fee: 'Standard',
              amount: '$20 per paper',
              appliesWhen: 'All papers not covered by the rows below',
            },
            {
              fee: 'Reduced',
              amount: '$10 per paper',
              appliesWhen:
                "Every author's institution is in a World Bank low-income or lower-middle-income economy",
            },
            {
              fee: 'Waived',
              amount: '$0',
              appliesWhen: "Every author's institution is in a World Bank low-income economy",
            },
          ]}
          rowKey="fee"
          pagination={false}
          rowHoverable={false}
          size="small"
          style={{ marginBottom: '1em' }}
        />
        <Paragraph>
          <ul>
            <li>The fee is per paper, not per author. A paper with many authors pays once.</li>
            <li>
              A venue may set a fee above $20 or use its own reduced-fee rules. Each venue
              states its fee in its call for papers, and the exact amount for a paper is shown
              in OpenReview before payment.
            </li>
            <li>
              The fee is set in US dollars. Checkout may also offer to pay in your local
              currency, at an exchange rate shown before you pay. If you pay in US dollars and
              your card or account uses another currency, your bank or payment provider
              converts it.
            </li>
            <li>
              Each submission to each venue is charged separately. A paper that is rejected and
              submitted to another venue pays that venue's fee.
            </li>
          </ul>
        </Paragraph>

        <Title level={5}>How payment works</Title>
        <Paragraph>
          Payment happens after the venue's full-paper deadline and before reviewing starts.
          Nothing is charged at the moment of submission.
        </Paragraph>
        <Paragraph>
          <ol>
            <li>
              <Text strong>Submit your paper.</Text> Authors submit to the venue on OpenReview
              as usual.
            </li>
            <li>
              <Text strong>Receive a payment task.</Text> After the full-paper deadline, each
              paper that owes a fee gets a payment task in the authors' OpenReview Tasks list.
              Authors also receive email reminders. Papers that qualify for a $0 fee are not
              asked to pay.
              <Screenshot
                src="01-author-console-pending.png"
                width={1280}
                height={300}
                caption="The payment task in the Author Console, before payment."
              />
            </li>
            <li>
              <Text strong>Choose who pays.</Text> Any one author can pay. An author can also
              send the payment link to someone paying on their behalf, such as a lab or
              department administrator. One payment settles the fee for all co-authors.
            </li>
            <li>
              <Text strong>Check out.</Text> The payer is taken to a secure checkout page
              hosted by Stripe, our payment processor. The page shows the venue, the paper and
              the amount, in US dollars or the payer's local currency. Before paying, the payer
              ticks a box to accept the{' '}
              <Link href="/legal/terms">OpenReview Terms of Use</Link> and the refund policy on
              this page.
              <Screenshot
                src="02-forum-submission-fee-button.png"
                width={1280}
                height={390}
                caption="The Pay Submission Fee button on the submission's forum page."
              />
              <Screenshot
                src="03-stripe-checkout.png"
                width={1052}
                height={924}
                caption="The Stripe checkout page, with US dollars selected as the currency."
              />
            </li>
            <li>
              <Text strong>Get confirmation and a receipt.</Text> When the payment succeeds,
              the paper is marked as paid in OpenReview and the payer receives a PDF receipt
              for the service, suitable for reimbursement.
              <Screenshot
                src="04-payment-confirmation.png"
                width={1280}
                height={540}
                caption="The confirmation page shown after payment, with a link back to the submission."
              />
              <Screenshot
                src="05-payment-confirmation-email.png"
                width={849}
                height={355}
                caption="The payment confirmation email, as shown on the OpenReview Notifications page."
              />
              <Screenshot
                src="06-author-console-complete.png"
                width={1280}
                height={300}
                caption="The payment task in the Author Console after payment. Completed tasks have a gray background."
              />
            </li>
            <li>
              <Text strong>The payment window closes.</Text> Each venue sets a closing date for
              payment. Papers still unpaid after that date are not sent to reviewers and may be
              desk rejected by the venue. OpenReview does not receive or store card or account
              details. Stripe processes the payment, and OpenReview keeps only a reference to
              the transaction and whether the paper's fee is settled. Reviewers and area chairs
              cannot see whether a paper's fee was paid, reduced or waived.
            </li>
          </ol>
        </Paragraph>

        <Title level={5}>Reduced fees and waivers</Title>
        <Paragraph>
          Reduced and waived fees are applied automatically based on the institutions listed in
          the authors' OpenReview profiles. There is no application form for fee waivers.
          Country income groups follow the{' '}
          <Typography.Link
            href="https://datahelpdesk.worldbank.org/knowledgebase/articles/906519-world-bank-country-and-lending-groups"
            target="_blank"
            rel="noopener noreferrer"
          >
            World Bank's published classification
          </Typography.Link>
          .
        </Paragraph>
        <Paragraph>
          A paper qualifies only when every author qualifies, because any one author can pay
          for the whole paper.
        </Paragraph>

        <Title level={5}>Refund policy</Title>
        <Paragraph>
          Submission fees are non-refundable once paid. The service begins when the fee is paid
          and the paper enters the venue's review process. No refund is given if a paper is
          later withdrawn, desk rejected, or rejected after review.
        </Paragraph>
        <Paragraph>There are two exceptions that are refunded in full:</Paragraph>
        <Paragraph>
          <ul>
            <li>
              <Text strong>Duplicate payment.</Text> The fee for the same paper was paid more
              than once.
            </li>
            <li>
              <Text strong>Mistaken payment.</Text> A payment was taken in error, for example
              for the wrong amount.
            </li>
          </ul>
        </Paragraph>
        <Paragraph>
          To request a refund, email payments@openreview.net with the venue name, the paper
          number and the receipt. Approved refunds are returned to the original payment method.
          The payer accepts this policy at checkout before paying.
        </Paragraph>

        <Title level={5}>Contact us</Title>
        <Paragraph>
          For any questions or concerns contact us at payments@openreview.net.
        </Paragraph>
        <Table
          columns={[
            { title: 'For', dataIndex: 'topic' },
            { title: 'Contact', dataIndex: 'contact' },
          ]}
          dataSource={[
            {
              topic: 'Payment problems, receipts and refund requests',
              contact: 'payments@openreview.net',
            },
            {
              topic: 'Questions or feedback about the fee policy',
              contact: 'fee-policy@openreview.net',
            },
            {
              topic: 'Mailing address',
              contact: '1150 Walnut St. Floor 2, Newton Highlands, MA 02461',
            },
          ]}
          rowKey="topic"
          pagination={false}
          rowHoverable={false}
          size="small"
          style={{ marginBottom: '1em' }}
        />
        <Paragraph>
          When writing about a payment, include the venue name, the paper number and the email
          address on your OpenReview profile. If none of the payment methods at checkout work
          for you, contact payments@openreview.net before the venue's payment closing date. See
          also the <Link href="/legal/terms">OpenReview Terms of Use</Link> and{' '}
          <Link href="/legal/privacy">Privacy Policy</Link>.
        </Paragraph>
      </Col>
    </Row>
  )
}
