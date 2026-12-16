import { screen, render } from '@testing-library/react'
import {
  getDefaultTimezone,
  getTagDispayText,
  getPath,
  getSubInvitationContentFieldDisplayValue,
  isInstitutionEmail,
  parseNumberField,
  prettyInvitationId,
  stringToObject,
  buildNoteUrl,
  sanitizeRedirectUrl,
  getNoteAuthorIds,
  getNoteAuthors,
  normalizeName,
  getDeviceFromUserAgent,
  getPaymentStatus,
  prettyContentValue,
  getTitleObjects,
  getTokenObjects,
  getCurrentInstitutionName,
} from '../lib/utils'
import '@testing-library/jest-dom'

jest.mock('nanoid', () => ({ nanoid: () => 'some id' }))

describe('utils', () => {
  test('describe browser and os in getDeviceFromUserAgent', () => {
    expect(
      getDeviceFromUserAgent(
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36'
      )
    ).toEqual('Chrome on Windows')
    expect(
      getDeviceFromUserAgent(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15'
      )
    ).toEqual('Safari on macOS')
    expect(
      getDeviceFromUserAgent(
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Safari/537.36 Edg/126.0.0.0'
      )
    ).toEqual('Edge on macOS')
    expect(
      getDeviceFromUserAgent(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1'
      )
    ).toEqual('Safari on iOS')
    expect(
      getDeviceFromUserAgent(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/126.0.6478.54 Mobile/15E148 Safari/604.1'
      )
    ).toEqual('Chrome on iOS')
    expect(
      getDeviceFromUserAgent(
        'Mozilla/5.0 (Linux; Android 14; SM-S928B) AppleWebKit/537.36 (KHTML, like Gecko) SamsungBrowser/25.0 Chrome/121.0.0.0 Mobile Safari/537.36'
      )
    ).toEqual('Samsung Internet on Android')
    expect(
      getDeviceFromUserAgent(
        'Mozilla/5.0 (X11; Linux x86_64; rv:127.0) Gecko/20100101 Firefox/127.0'
      )
    ).toEqual('Firefox on Linux')

    // browser-only and os-only matches
    expect(getDeviceFromUserAgent('curl/8.6.0')).toEqual('API client')
    expect(getDeviceFromUserAgent('openreview-py/1.49.2 (Python/3.11)')).toEqual(
      'openreview-py'
    )
    expect(
      getDeviceFromUserAgent('Mozilla/5.0 (Windows NT 10.0; Trident/7.0; rv:11.0) like Gecko')
    ).toEqual('Windows')

    // client-controlled values are never returned raw
    expect(getDeviceFromUserAgent('some unrecognized client')).toEqual('Unknown device')
    expect(getDeviceFromUserAgent(undefined)).toEqual('Device not reported')
    expect(getDeviceFromUserAgent('')).toEqual('Device not reported')
  })

  test('convert string to object in stringToObject', () => {
    let prefilledValues = {}
    expect(stringToObject(prefilledValues)).toEqual(undefined)

    prefilledValues = { 'edit.note.content.title': 'some prefilled title' }
    expect(stringToObject(prefilledValues)).toEqual({
      content: { title: { value: 'some prefilled title' } },
    })

    // query has duplicated key to pass array type
    prefilledValues = {
      'edit.note.content.reject_reason': [
        'Other',
        'Other',
        'Reviewer never submitted their review',
      ],
    }
    expect(stringToObject(prefilledValues)).toEqual({
      content: {
        reject_reason: { value: ['Other', 'Reviewer never submitted their review'] },
      },
    })

    // fill multiple fields
    prefilledValues = {
      'edit.note.content.title': 'some prefilled title',
      'edit.note.content.reject_reason': [
        'Other',
        'Other',
        'Reviewer never submitted their review',
      ],
      'edit.note.content.comment': 'some prefilled comment',
    }
    expect(stringToObject(prefilledValues)).toEqual({
      content: {
        title: { value: 'some prefilled title' },
        reject_reason: { value: ['Other', 'Reviewer never submitted their review'] },
        comment: { value: 'some prefilled comment' },
      },
    })
  })

  test('validate institution email in isInstitutionEmail', () => {
    const institutionDomains = ['umass.edu', 'cs.umass.edu']

    let validEmail = 'test@umass.edu'
    expect(isInstitutionEmail(validEmail, institutionDomains)).toEqual(true)

    validEmail = 'test@cs.umass.edu'
    expect(isInstitutionEmail(validEmail, institutionDomains)).toEqual(true)

    let subdomainEmailNotInInstitutionList = 'test@alumni.umass.edu'
    expect(isInstitutionEmail(subdomainEmailNotInInstitutionList, institutionDomains)).toEqual(
      false
    )

    let invalidEmail = 'test@umass.com'
    expect(isInstitutionEmail(invalidEmail, institutionDomains)).toEqual(false)

    invalidEmail = 'test@fakeumass.com'
    expect(isInstitutionEmail(invalidEmail, institutionDomains)).toEqual(false)

    invalidEmail = 'test@fakeumass.edu'
    expect(isInstitutionEmail(invalidEmail, institutionDomains)).toEqual(false)

    invalidEmail = 'test@cs.edu'
    expect(isInstitutionEmail(invalidEmail, institutionDomains)).toEqual(false)
  })

  test('return timezone label and value in getDefaultTimezone if there is a match', () => {
    const originalDate = global.Date
    // #region no offset
    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => 0,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT)')).toEqual(true)
    // #endregion

    // #region positive offset
    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => 60,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT -1:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => 120,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT -2:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => 180,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT -3:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => 210,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT -3:30)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => 240,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT -4:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => 270,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT -4:30)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => 300,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT -5:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => 360,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT -6:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => 420,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT -7:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => 480,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT -8:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => 540,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT -9:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => 600,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT -10:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => 660,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT -11:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => 720,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT -12:00)')).toEqual(true)
    // #endregion

    // #region negative offset
    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -60,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +1:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -120,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +2:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -180,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +3:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -210,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +3:30)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -240,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +4:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -270,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +4:30)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -300,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +5:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -330,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +5:30)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -345,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +5:45)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -360,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +6:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -390,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +6:30)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -420,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +7:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -480,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +8:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -525,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +8:45)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -540,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +9:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -570,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +9:30)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -600,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +10:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -630,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +10:30)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -660,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +11:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -690,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +11:30)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -720,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +12:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -765,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +12:45)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -780,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +13:00)')).toEqual(true)

    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => -840,
    }))
    expect(getDefaultTimezone().label.startsWith('(GMT +14:00)')).toEqual(true)
    // #endregion

    // #region non-matching offset
    global.Date = jest.fn(() => ({
      getTimezoneOffset: () => 123,
    }))
    expect(getDefaultTimezone()).toEqual(null)
    // #endregion

    global.Date = originalDate
  })

  test("return path from sub invitation's edit.invitation", () => {
    let contentKey
    let expectedPath
    let resultPath

    // #region no invitation
    contentKey = 'activation_date'
    let subInvitation = {
      edit: {
        content: {
          [contentKey]: {},
        },
        invitation: undefined,
      },
    }

    expectedPath = null
    resultPath = getPath(subInvitation.edit.invitation, contentKey)
    expect(expectedPath).toEqual(resultPath)
    // #endregion

    // #region no matching path
    contentKey = 'activation_date'
    subInvitation = {
      edit: {
        content: {
          [contentKey]: {},
        },
        invitation: {
          cdate: '${2/content/not_activation_date/value}',
        },
      },
    }

    expectedPath = null
    resultPath = getPath(subInvitation.edit.invitation, contentKey)
    expect(expectedPath).toEqual(resultPath)
    // #endregion

    // #region simple direct map
    contentKey = 'activation_date'
    subInvitation = {
      edit: {
        content: {
          [contentKey]: {},
        },
        invitation: {
          cdate: '${2/content/activation_date/value}',
        },
      },
    }

    expectedPath = 'cdate'
    resultPath = getPath(subInvitation.edit.invitation, contentKey)
    expect(expectedPath).toEqual(resultPath)
    // #endregion

    // #region multiple map take first hit
    contentKey = 'deadline'
    subInvitation = {
      edit: {
        content: {
          [contentKey]: {},
        },
        invitation: {
          duedate: '${2/content/deadline/value}',
          expdate: '${2/content/deadline/value}+1800000',
        },
      },
    }

    expectedPath = 'duedate' // will match duedate first
    resultPath = getPath(subInvitation.edit.invitation, contentKey)
    expect(expectedPath).toEqual(resultPath)
    // #endregion

    // #region ignore manipulation expression
    contentKey = 'deadline'
    subInvitation = {
      edit: {
        content: {
          [contentKey]: {},
        },
        invitation: {
          expdate: '${2/content/deadline/value}+1800000',
        },
      },
    }

    expectedPath = 'expdate'
    resultPath = getPath(subInvitation.edit.invitation, contentKey)
    expect(expectedPath).toEqual(resultPath)
    // #endregion

    // #region get nested path in invitation content
    contentKey = 'email_authors'
    subInvitation = {
      edit: {
        content: {
          [contentKey]: {},
        },
        invitation: {
          content: {
            email_authors: {
              value: '${4/content/email_authors/value}',
            },
          },
        },
      },
    }

    expectedPath = 'content.email_authors.value'
    resultPath = getPath(subInvitation.edit.invitation, contentKey)
    expect(expectedPath).toEqual(resultPath)
    // #endregion

    // #region get nested path in edit.note
    contentKey = 'note_license'
    subInvitation = {
      edit: {
        content: {
          [contentKey]: {},
        },
        invitation: {
          edit: {
            note: {
              license: {
                param: {
                  enum: ['${7/content/note_license/value}'],
                },
              },
            },
          },
        },
      },
    }

    expectedPath = 'edit.note.license.param.enum'
    resultPath = getPath(subInvitation.edit.invitation, contentKey)
    expect(expectedPath).toEqual(resultPath)
    // #endregion

    // #region get nested path in edit.note.content
    contentKey = 'pdf_readers'
    subInvitation = {
      edit: {
        content: {
          [contentKey]: {},
        },
        invitation: {
          edit: {
            note: {
              content: {
                pdf: {
                  readers: ['${7/content/pdf_readers/value}'],
                },
              },
            },
          },
        },
      },
    }

    expectedPath = 'edit.note.content.pdf.readers'
    resultPath = getPath(subInvitation.edit.invitation, contentKey)
    expect(expectedPath).toEqual(resultPath)
    // #endregion
  })

  test('return sub invitation value for display from workflow invitation', () => {
    let workflowInvitation
    let path
    let expectedValue
    let resultValue

    // #region path not found
    workflowInvitation = {}
    path = null
    expectedValue = null
    resultValue = getSubInvitationContentFieldDisplayValue(workflowInvitation, path)
    expect(expectedValue).toEqual(resultValue)
    // #endregion

    // #region boolean/string value
    workflowInvitation = {
      id: 'ICLR.cc/2025/Conference/-/Submission',
      content: { email_authors: { value: false } },
    }
    path = 'content.email_authors.value'
    expectedValue = 'false'
    resultValue = getSubInvitationContentFieldDisplayValue(workflowInvitation, path, 'boolean')
    expect(expectedValue).toEqual(resultValue)

    resultValue = getSubInvitationContentFieldDisplayValue(workflowInvitation, path)
    expect(expectedValue).toEqual(resultValue)
    // #endregion

    // #region script not to show actual script
    workflowInvitation = {
      id: 'ICLR.cc/2025/Conference/-/Confidential_Comment',
      edit: {
        invitation: {
          preprocess: 'async func...',
        },
      },
    }
    path = 'edit.invitation.preprocess'
    expectedValue = 'script'
    resultValue = getSubInvitationContentFieldDisplayValue(workflowInvitation, path, 'script')
    expect(expectedValue).toEqual(resultValue)
    // #endregion

    // #region date as formatted string
    workflowInvitation = {
      id: 'ICLR.cc/2025/Conference/-/Confidential_Comment',
      edit: {
        invitation: {
          expdate: 1726752060851,
        },
      },
    }
    path = 'edit.invitation.expdate'
    expectedValue = 'Sep 19, 2024, 13:21 UTC'
    resultValue = getSubInvitationContentFieldDisplayValue(
      workflowInvitation,
      path,
      'date',
      'UTC' // github ci timezone
    )
    expect(expectedValue).toEqual(resultValue)
    // #endregion

    // #region content field show object keys
    workflowInvitation = {
      id: 'ICLR.cc/2025/Conference/-/Confidential_Comment',
      edit: {
        note: {
          content: {
            title: {
              order: 1,
              description:
                'Title of paper. Add TeX formulas using the following formats: $In-line Formula$ or $$Block Formula$$.',
              value: {
                param: {
                  type: 'string',
                  regex: '^.{1,250}$',
                },
              },
            },
            authors: {
              order: 2,
              value: {
                param: {
                  type: 'string[]',
                  regex: '[^;,\\n]+(,[^,\\n]+)*',
                  hidden: true,
                },
              },
            },
            authorids: {
              order: 3,
              description:
                'Search author profile by first, middle and last name or email address. If the profile is not found, you can add the author by completing first, middle, and last names as well as author email address.',
              value: {
                param: {
                  type: 'profile[]',
                  regex:
                    "^~\\S+$|^[a-z0-9!#$%&'*+/=?^_`{|}~-]+(?:\\.[a-z0-9!#$%&'*+/=?^_`{|}~-]+)*@(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\\.)+[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$",
                  mismatchError: 'must be a valid email or profile ID',
                },
              },
            },
            TLDR: {
              order: 5,
              description: '"Too Long; Didn\'t Read": a short sentence describing your paper',
              value: {
                param: {
                  fieldName: 'TL;DR',
                  type: 'string',
                  maxLength: 250,
                  optional: true,
                  deletable: true,
                },
              },
            },
            abstract: {
              order: 6,
              description:
                'Abstract of paper. Add TeX formulas using the following formats: $In-line Formula$ or $$Block Formula$$.',
              value: {
                param: {
                  type: 'string',
                  maxLength: 5000,
                  markdown: true,
                  input: 'textarea',
                },
              },
            },
            pdf: {
              order: 7,
              description: 'Upload a PDF file that ends with .pdf.',
              value: {
                param: {
                  type: 'file',
                  maxSize: 50,
                  extensions: ['pdf'],
                },
              },
            },
            subject_area: {
              order: 10,
              description: 'Select one subject area.',
              value: {
                param: {
                  type: 'string',
                  enum: [
                    '3D from multi-view and sensors',
                    '3D from single images',
                    'Adversarial attack and defense',
                    'Autonomous driving',
                    'Biometrics',
                    'Computational imaging',
                    'Computer vision for social good',
                    'Computer vision theory',
                    'Datasets and evaluation',
                  ],
                  input: 'select',
                },
              },
            },
            venue: {
              value: {
                param: {
                  const: 'ICLR 2025 Conference Submission',
                  hidden: true,
                },
              },
            },
            venueid: {
              value: {
                param: {
                  const: 'ICLR.cc/2025/Conference/Submission',
                  hidden: true,
                },
              },
            },
          },
        },
      },
    }
    path = 'edit.note.content'

    resultValue = getSubInvitationContentFieldDisplayValue(workflowInvitation, path, 'content')

    expect(resultValue.props.children[0].length).toEqual(3) // 3 are displayed
    expect(resultValue.props.children[1].props.children.length).toEqual(6) // 6 are hidden in collapse
    // #endregion

    // #region enum field show descriptions
    workflowInvitation = {
      id: 'ICLR.cc/2025/Conference/-/Confidential_Comment',
      domain: 'ICLR.cc/2025/Conference',
      edit: {
        invitation: {
          edit: {
            note: {
              readers: {
                param: {
                  items: [
                    {
                      value: 'ICLR.cc/2025/Conference/Program_Chairs',
                      optional: false,
                      description: 'Program Chairs',
                    },
                    {
                      value:
                        'ICLR.cc/2025/Conference/Submission${8/content/noteNumber/value}/Senior_Area_Chairs',
                      optional: false,
                      description: 'Assigned Senior Area Chairs',
                    },
                    {
                      value:
                        'ICLR.cc/2025/Conference/Submission${8/content/noteNumber/value}/Area_Chairs',
                      optional: true,
                      description: 'Assigned Area Chairs',
                    },
                    {
                      value:
                        'ICLR.cc/2025/Conference/Submission${8/content/noteNumber/value}/Reviewers/Submitted',
                      optional: true,
                      description: 'Assigned Reviewers who already submitted their review',
                    },
                  ],
                },
              },
            },
          },
        },
      },
    }
    path = 'edit.invitation.edit.note.readers.param.items'

    resultValue = getSubInvitationContentFieldDisplayValue(
      workflowInvitation,
      path,
      'object[]'
    )
    expect(resultValue.props.children[0].length).toEqual(3) // 3 are displayed
    expect(resultValue.props.children[1].props.children.length).toEqual(1) // 1 in collapse
    expect(resultValue.props.children[0][0].props.children).toEqual('Program Chairs')
    expect(resultValue.props.children[0][1].props.children).toEqual(
      'Assigned Senior Area Chairs'
    )
    expect(resultValue.props.children[0][2].props.children).toEqual('Assigned Area Chairs')
    expect(resultValue.props.children[1].props.children[0].props.children).toEqual(
      'Assigned Reviewers who already submitted their review'
    )
    // #endregion

    // #region enum field with no descriptions (show pretty value)
    workflowInvitation = {
      id: 'ABCD.cc/2025/Conference/-/Official_Comment',
      domain: 'ABCD.cc/2025/Conference',
      edit: {
        invitation: {
          edit: {
            note: {
              readers: {
                param: {
                  items: [
                    // no description
                    {
                      value: 'ABCD.cc/2025/Conference/Program_Chairs',
                      optional: false,
                    },
                    {
                      value:
                        'ABCD.cc/2025/Conference/Submission/${8/content/noteNumber/value}/Reviewers',
                      optional: true,
                    },
                    {
                      value:
                        'ABCD.cc/2025/Conference/Submission/${8/content/noteNumber/value}/Authors',
                      optional: true,
                    },
                  ],
                },
              },
            },
          },
        },
      },
    }
    path = 'edit.invitation.edit.note.readers.param.items'

    resultValue = getSubInvitationContentFieldDisplayValue(
      workflowInvitation,
      path,
      'object[]'
    )
    expect(resultValue.props.children[0].length).toEqual(3) // 3 are displayed
    expect(resultValue.props.children[0][0].props.children).toEqual('Program Chairs')
    expect(resultValue.props.children[0][1].props.children).toEqual(
      'Submission  {noteNumber} Reviewers'
    )
    expect(resultValue.props.children[0][2].props.children).toEqual(
      'Submission  {noteNumber} Authors'
    )
    // #endregion

    // #region reader field show value segments
    workflowInvitation = {
      id: 'ICLR.cc/2025/Conference/-/Official_Review',
      domain: 'ICLR.cc/2025/Conference',
      edit: {
        invitation: {
          edit: {
            note: {
              readers: [
                'ICLR.cc/2025/Conference/Program_Chairs',
                'ICLR.cc/2025/Conference/Submission${5/content/noteNumber/value}/Senior_Area_Chairs',
                'ICLR.cc/2025/Conference/Submission${5/content/noteNumber/value}/Area_Chairs',
                'ICLR.cc/2025/Conference/Submission${5/content/noteNumber/value}/Reviewers',
              ],
            },
          },
        },
      },
    }
    path = 'edit.invitation.edit.note.readers'
    resultValue = getSubInvitationContentFieldDisplayValue(
      workflowInvitation,
      path,
      'string[]'
    )

    expect(resultValue.props.children[0][0].props.children[0]).toEqual('Program Chairs')
    expect(resultValue.props.children[0][1].props.children).toEqual([
      'Submission ',
      expect.objectContaining({ type: 'em', props: { children: 'noteNumber' } }),
      ' Senior Area Chairs',
    ])
    expect(resultValue.props.children[0][2].props.children).toEqual([
      'Submission ',
      expect.objectContaining({ type: 'em', props: { children: 'noteNumber' } }),
      ' Area Chairs',
    ])
    expect(resultValue.props.children[1].props.children[0].props.children).toEqual([
      'Submission ',
      expect.objectContaining({ type: 'em', props: { children: 'noteNumber' } }),
      ' Reviewers',
    ])
    // #endregion
  })

  test('return human readable invitation id in prettyInvitationId', () => {
    let invitationId = 'TestVenue/Conference/-/Submission'
    let expectedValue = 'Submission'

    expect(prettyInvitationId(invitationId)).toEqual(expectedValue)

    // do not remove token ending with digits
    invitationId = 'ICML.cc/2025/Conference/Reviewers/-/robust_affinity_Q75'
    expectedValue = 'robust affinity Q75'
    expect(prettyInvitationId(invitationId)).toEqual(expectedValue)

    // take last two tokens
    invitationId = 'TestVenue/Reviewers/-/~First_Last1/Responsibility/Acknowledgement'
    expectedValue = 'Responsibility Acknowledgement'
    expect(prettyInvitationId(invitationId)).toEqual(expectedValue)

    // pretty print tilde id
    invitationId = 'TestVenue/Paper1/-/~First_Last1_Volunteer_to_Review_Approval'
    expectedValue = 'First Last  Volunteer to Review Approval'
    expect(prettyInvitationId(invitationId)).toEqual(expectedValue)
  })

  test('return confidence number in parseNumberField', () => {
    let confidenceString = '1 - Not Confident: not confident at all'
    let expectedValue = 1

    expect(parseNumberField(confidenceString)).toEqual(expectedValue)

    confidenceString = '4 - High Confidence - Reviewer is Highly familiar with the topic' // no colon
    expectedValue = 4

    expect(parseNumberField(confidenceString)).toEqual(expectedValue)
  })

  test('return display text for label', () => {
    process.env.SUPER_USER = 'OpenReview.net'
    // not to show invitation group when it's same as signature
    let tag = {
      invitation: 'OpenReview.net/Support/-/Profile_Moderation_Label',
      label: 'spam user',
      profile: '~Test_User1',
      readers: ['OpenReview.net/Support'],
      signature: 'OpenReview.net/Support',
    }

    let expectedValue = 'OpenReview Support Profile Moderation Label spam user'
    expect(getTagDispayText(tag, false)).toEqual(expectedValue)

    // show profile id when the param is true (for page other than profile/moderation)
    tag = {
      invitation: 'OpenReview.net/Support/-/Profile_Moderation_Label',
      label: 'spam user',
      profile: '~Test_User1',
      readers: ['OpenReview.net/Support'],
      signature: 'OpenReview.net/Support',
    }

    expectedValue = 'OpenReview Support Profile Moderation Label Test User spam user'
    expect(getTagDispayText(tag, true)).toEqual(expectedValue)

    // show label for vouch invitation (show profile id false)- highlight signature
    tag = {
      invitation: 'OpenReview.net/Support/-/Vouch',
      label: 'vouch',
      profile: '~Test_User1',
      readers: ['OpenReview.net/Support'],
      signature: '~Mentor_User1',
    }

    expectedValue = 'Vouched by Mentor User'
    const { container } = render(getTagDispayText(tag, false))
    expect(container.textContent).toEqual(expectedValue)
    expect(screen.getByText('Mentor User')).toHaveClass('highlight')

    // show label for vouch invitation (show profile id true)-does not have hightlight as it's not used
    tag = {
      invitation: 'OpenReview.net/Support/-/Vouch',
      label: 'vouch',
      profile: '~Test_User1',
      readers: ['OpenReview.net/Support'],
      signature: '~Mentor_User1',
    }

    expectedValue = '~Mentor_User1 vouch ~Test_User1'
    expect(getTagDispayText(tag, true)).toEqual(expectedValue)

    // not to duplicate signature and invitation
    tag = {
      invitation: 'ICML.cc/2023/Conference/Reviewers/-/Assignment_Count',
      label: undefined,
      weight: 25,
      profile: '~Test_User1',
      readers: ['ICML.cc/2023/Conference'],
      signature: 'ICML.cc/2023/Conference',
    }

    expectedValue = 'ICML 2023 Conference Assignment Count (25)'
    const { container: conferenceTagContainer } = render(getTagDispayText(tag, false))
    expect(conferenceTagContainer.textContent).toEqual(expectedValue)
    expect(screen.getByText('ICML 2023 Conference')).toHaveClass('highlight')
  })

  test('return note url in buildNoteUrl', () => {
    let id, forum, content, options, expectedValue

    // news - by paper hash
    id = null
    forum = null
    content = { paperhash: { value: 'some|paperhash' } }
    options = { usePaperHashUrl: true }
    expectedValue = '/forum/some|paperhash'
    expect(buildNoteUrl(id, forum, content, options)).toEqual(expectedValue)

    // forum = id
    id = 'someNoteId'
    forum = 'someNoteId'
    content = {}
    options = {}
    expectedValue = '/forum?id=someNoteId'
    expect(buildNoteUrl(id, forum, content, options)).toEqual(expectedValue)

    // forum != id
    id = 'someNoteId'
    forum = 'someForumId'
    content = {}
    options = {}
    expectedValue = '/forum?id=someForumId&noteId=someNoteId'
    expect(buildNoteUrl(id, forum, content, options)).toEqual(expectedValue)
  })

  test('return redirect url in sanitizeRedirectUrl', () => {
    let redirect, expectedValue

    //allowed redirect url
    redirect = '/tasks'
    expectedValue = '/tasks'
    expect(sanitizeRedirectUrl(redirect)).toEqual(expectedValue)

    //allowed redirect url with query param
    redirect = '/profile?id=~Test_User1'
    expectedValue = '/profile?id=~Test_User1'
    expect(sanitizeRedirectUrl(redirect)).toEqual(expectedValue)

    //allowed redirect url with mutiple query param
    redirect = '/forum?id=someForumId&noteId=someNoteId'
    expectedValue = '/forum?id=someForumId&noteId=someNoteId'
    expect(sanitizeRedirectUrl(redirect)).toEqual(expectedValue)

    //allowed redirect url with query param and hash
    redirect = '/group?id=some/group/id#tab-recent-activity'
    expectedValue = '/group?id=some/group/id#tab-recent-activity'
    expect(sanitizeRedirectUrl(redirect)).toEqual(expectedValue)

    //external url
    redirect = 'https://google.com/test'
    expectedValue = '/'
    expect(sanitizeRedirectUrl(redirect)).toEqual(expectedValue)

    //javascript url
    redirect = 'javascript:alert("some alert")'
    expectedValue = '/'
    expect(sanitizeRedirectUrl(redirect)).toEqual(expectedValue)
  })

  test('return authorids correctly', () => {
    let note, isV2Note, expectedValue, edit

    // v1 note
    note = {
      content: {
        authorids: ['~Test_User1', '~Test_User2'],
      },
    }
    isV2Note = false
    expectedValue = ['~Test_User1', '~Test_User2']
    expect(getNoteAuthorIds(note, isV2Note)).toEqual(expectedValue)

    // v2 note - authors+authorids schema
    note = {
      content: {
        authors: { value: ['Test User1', 'Test User2'] },
        authorids: { value: ['~Test_User1', '~Test_User2'] },
      },
    }
    isV2Note = true
    expectedValue = ['~Test_User1', '~Test_User2']
    expect(getNoteAuthorIds(note, isV2Note)).toEqual(expectedValue)

    // v2 note - object author schema
    note = {
      content: {
        authors: {
          value: [
            { username: '~Test_User1', fullname: 'Test User1', institutions: [] },
            { username: '~Test_User2', fullname: 'Test User2', institutions: [] },
          ],
        },
      },
    }
    isV2Note = true
    expectedValue = ['~Test_User1', '~Test_User2']
    expect(getNoteAuthorIds(note, isV2Note)).toEqual(expectedValue)

    // edit - author coreference for authors+authorids schema
    edit = {
      content: {},
      note: {
        content: {
          authorids: {
            value: {
              replace: {
                index: 0,
                value: '',
              },
            },
          },
        },
      },
    }
    isV2Note = true
    expectedValue = undefined
    expect(getNoteAuthorIds(edit.note, isV2Note)).toEqual(expectedValue)

    // edit - author coreference for object author schema (use authors instead of authorids)
    edit = {
      content: {},
      note: {
        content: {
          authors: {
            value: {
              replace: {
                index: 0,
                value: '',
              },
            },
          },
        },
      },
    }
    isV2Note = true
    expectedValue = undefined
    expect(getNoteAuthorIds(edit.note, isV2Note)).toEqual(expectedValue)
  })

  test('return author names correctly', () => {
    let note, isV2Note, expectedValue, edit

    // v1 note
    note = {
      content: {
        authors: ['Test User1', 'Test User2'],
      },
    }
    isV2Note = false
    expectedValue = ['Test User1', 'Test User2']
    expect(getNoteAuthors(note, isV2Note)).toEqual(expectedValue)

    // v1 note with original
    note = {
      content: {
        authors: ['submission authors'],
      },
      details: {
        original: {
          content: {
            authors: ['Test User1', 'Test User2'],
          },
        },
      },
    }
    isV2Note = false
    expectedValue = ['Test User1', 'Test User2']
    expect(getNoteAuthors(note, isV2Note)).toEqual(expectedValue)

    // v2 note - authors+authorids schema
    note = {
      content: {
        authors: { value: ['Test User1', 'Test User2'] },
        authorids: { value: ['~Test_User1', '~Test_User2'] },
      },
    }
    isV2Note = true
    expectedValue = ['Test User1', 'Test User2']
    expect(getNoteAuthors(note, isV2Note)).toEqual(expectedValue)

    // v2 note - object author schema
    note = {
      content: {
        authors: {
          value: [
            { username: '~Test_User1', fullname: 'Test User1', institutions: [] },
            { username: '~Test_User2', fullname: 'Test User2', institutions: [] },
          ],
        },
      },
    }
    isV2Note = true
    expectedValue = ['Test User1', 'Test User2']
    expect(getNoteAuthors(note, isV2Note)).toEqual(expectedValue)

    // edit - author coreference for authors+authorids schema
    edit = {
      content: {},
      note: {
        content: {
          authorids: {
            value: {
              replace: {
                index: 0,
                value: '',
              },
            },
          },
        },
      },
    }
    isV2Note = true
    expectedValue = undefined
    expect(getNoteAuthors(edit.note, isV2Note)).toEqual(expectedValue)

    // edit - author coreference for object author schema (use authors instead of authorids)
    edit = {
      content: {},
      note: {
        content: {
          authors: {
            value: {
              replace: {
                index: 0,
                value: '',
              },
            },
          },
        },
      },
    }
    isV2Note = true
    expectedValue = undefined
    expect(getNoteAuthors(edit.note, isV2Note)).toEqual(expectedValue)
  })

  test('return normalized name', () => {
    let fullname, expectedNormalizedName

    // normal name
    fullname = 'Test User'
    expectedNormalizedName = 'Test User'
    expect(normalizeName(fullname)).toEqual(expectedNormalizedName)

    // name with extra spaces
    fullname = '  Test   User  '
    expectedNormalizedName = 'Test User'
    expect(normalizeName(fullname)).toEqual(expectedNormalizedName)

    // name with fullwidth characters
    fullname = 'Ｔｅｓｔ　Ｕｓｅｒ'
    expectedNormalizedName = 'Test User'
    expect(normalizeName(fullname)).toEqual(expectedNormalizedName)

    // name with Diacritical Marks
    fullname = 'Tést Üsér'
    expectedNormalizedName = 'Test User'
    expect(normalizeName(fullname)).toEqual(expectedNormalizedName)
    fullname = 'Test O’Connor'
    expectedNormalizedName = 'Test O Connor'
    expect(normalizeName(fullname)).toEqual(expectedNormalizedName)

    // name with chinese characters
    fullname = '用户全名'
    expectedNormalizedName = '用户全名'
    expect(normalizeName(fullname)).toEqual(expectedNormalizedName)

    // name with different kinds of hyphen,dot,underscore
    fullname = 'Some-differnt–kind—First Some.kind•of‧Middle Some_kinds＿of﹏last◌̲Name'
    expectedNormalizedName =
      'Some differnt kind First Some kind of Middle Some kinds of last Name'
    expect(normalizeName(fullname)).toEqual(expectedNormalizedName)

    // some other special characters
    fullname = 'ﬁle ﬂow Ⅻ ①'
    expectedNormalizedName = 'file flow XII 1'
    expect(normalizeName(fullname)).toEqual(expectedNormalizedName)
  })

  test('return author list object in prettyContentValue for author{} type', () => {
    const reciprocal_reviewers = [
      { username: '~Test_User1', fullname: 'Test User' },
      { username: 'test@email.com', fullname: 'Email User' },
    ]
    expect(prettyContentValue(reciprocal_reviewers, 'author{}')).toEqual({
      isObjAuthorList: true,
      authors: reciprocal_reviewers,
    })

    // fallback to string if presentation is not author{}
    expect(prettyContentValue(reciprocal_reviewers, 'string')).toEqual(
      JSON.stringify(reciprocal_reviewers, undefined, 2).replace(/"/g, '')
    )
  })

  test('returns plain text label in getTitleObjects', () => {
    const maliciousTitle = 'xss<img src=x onerror=alert(123)>test'
    const notes = [
      {
        id: 'some id',
        forum: 'some id',
        version: 2,
        content: {
          title: { value: maliciousTitle },
          authors: { value: ['<script>alert(123)</script>Attacker'] },
          authorids: { value: ['~Attacker1'] },
        },
      },
    ]

    const [titleObj] = getTitleObjects(notes, 'xss')

    expect(titleObj.label).toBe(maliciousTitle)
    expect(titleObj.label).not.toMatch(/<strong/i)
    expect(titleObj.subtitle).toBe('<script>alert(123)</script>Attacker')
    expect(titleObj.subtitle).not.toMatch(/<strong/i)

    expect(titleObj.value).toBe(maliciousTitle)
  })

  test('return payment status in getPaymentStatus', async () => {
    // isPaperActive is undefined where getPaymentStatus must not call it
    let paymentInvitation, payments, isPaperActive, expectedValue, resultValue

    // #region no payment invitation
    paymentInvitation = null
    isPaperActive = undefined
    resultValue = await getPaymentStatus(paymentInvitation, payments, isPaperActive)
    expectedValue = null
    expect(expectedValue).toEqual(resultValue)
    // #endregion

    // #region deleted payment invitation + paid
    paymentInvitation = {
      id: 'somePaymentInvitaitonId',
      content: { amount: { value: '123' } },
      ddate: new Date().getTime(),
    }
    payments = [{ status: 'paid' }]
    isPaperActive = undefined
    resultValue = await getPaymentStatus(paymentInvitation, payments, isPaperActive)
    expectedValue = {
      invitationId: 'somePaymentInvitaitonId',
      amount: '123',
      status: 'paidInvitationDeleted',
      payment: { status: 'paid' },
    }
    expect(expectedValue).toEqual(resultValue)
    // #endregion

    // #region deleted payment invitation + waived
    paymentInvitation = {
      id: 'somePaymentInvitaitonId',
      content: { amount: { value: '123' } },
      ddate: new Date().getTime(),
    }
    payments = [{ status: 'waived' }]
    isPaperActive = undefined
    resultValue = await getPaymentStatus(paymentInvitation, payments, isPaperActive)
    expectedValue = {
      invitationId: 'somePaymentInvitaitonId',
      amount: '123',
      status: 'waivedInvitationDeleted',
      payment: { status: 'waived' },
    }
    expect(expectedValue).toEqual(resultValue)
    // #endregion

    // #region expired payment invitation + no payment
    paymentInvitation = {
      id: 'somePaymentInvitaitonId',
      content: { amount: { value: '123' } },
      expdate: new Date().getTime() - 1,
    }
    payments = []
    isPaperActive = undefined
    resultValue = await getPaymentStatus(paymentInvitation, payments, isPaperActive)
    expectedValue = null
    expect(expectedValue).toEqual(resultValue)
    // #endregion

    // #region expired payment invitation + paid
    paymentInvitation = {
      id: 'somePaymentInvitaitonId',
      content: { amount: { value: '123' } },
      expdate: new Date().getTime() - 1,
    }
    payments = [{ status: 'paid' }]
    isPaperActive = undefined
    resultValue = await getPaymentStatus(paymentInvitation, payments, isPaperActive)
    expectedValue = {
      invitationId: 'somePaymentInvitaitonId',
      amount: '123',
      status: 'paid',
      payment: { status: 'paid' },
    }
    expect(expectedValue).toEqual(resultValue)
    // #endregion

    // #region expired payment invitation + waived
    paymentInvitation = {
      id: 'somePaymentInvitaitonId',
      content: { amount: { value: '123' } },
      expdate: new Date().getTime() - 1,
    }
    payments = [{ status: 'waived' }]
    isPaperActive = undefined
    resultValue = await getPaymentStatus(paymentInvitation, payments, isPaperActive)
    expectedValue = {
      invitationId: 'somePaymentInvitaitonId',
      amount: '123',
      status: 'waived',
      payment: { status: 'waived' },
    }
    expect(expectedValue).toEqual(resultValue)
    // #endregion

    // #region expired payment invitation + pending
    paymentInvitation = {
      id: 'somePaymentInvitaitonId',
      content: { amount: { value: '123' } },
      expdate: new Date().getTime() - 1,
    }
    payments = [{ status: 'pending' }]
    isPaperActive = undefined
    resultValue = await getPaymentStatus(paymentInvitation, payments, isPaperActive)
    expectedValue = {
      invitationId: 'somePaymentInvitaitonId',
      amount: '123',
      status: 'inProgressNotCancelable',
      payment: { status: 'pending' },
    }
    expect(expectedValue).toEqual(resultValue)
    // #endregion

    // #region expired payment invitation + disputed
    paymentInvitation = {
      id: 'somePaymentInvitaitonId',
      content: { amount: { value: '123' } },
      expdate: new Date().getTime() - 1,
    }
    payments = [{ status: 'disputed' }]
    isPaperActive = undefined
    resultValue = await getPaymentStatus(paymentInvitation, payments, isPaperActive)
    expectedValue = {
      invitationId: 'somePaymentInvitaitonId',
      amount: '123',
      status: 'disputed',
    }
    expect(expectedValue).toEqual(resultValue)
    // #endregion

    // #region expired payment invitation + refunded
    paymentInvitation = {
      id: 'somePaymentInvitaitonId',
      content: { amount: { value: '123' } },
      expdate: new Date().getTime() - 1,
    }
    payments = [{ status: 'refunded' }]
    isPaperActive = undefined
    resultValue = await getPaymentStatus(paymentInvitation, payments, isPaperActive)
    expectedValue = {
      invitationId: 'somePaymentInvitaitonId',
      amount: '123',
      status: 'refunded',
    }
    expect(expectedValue).toEqual(resultValue)
    // #endregion

    // #region active payment invitation + no payment + active paper
    paymentInvitation = {
      id: 'somePaymentInvitaitonId',
      content: { amount: { value: '123' } },
    }
    payments = []
    isPaperActive = () => true
    resultValue = await getPaymentStatus(paymentInvitation, payments, isPaperActive)
    expectedValue = {
      invitationId: 'somePaymentInvitaitonId',
      amount: '123',
      status: 'payable',
    }
    expect(expectedValue).toEqual(resultValue)
    // #endregion

    // #region active payment invitation with future expdate + no payment + active paper
    paymentInvitation = {
      id: 'somePaymentInvitaitonId',
      content: { amount: { value: '123' } },
      expdate: new Date().getTime() + 10000,
    }
    payments = []
    isPaperActive = () => true
    resultValue = await getPaymentStatus(paymentInvitation, payments, isPaperActive)
    expectedValue = {
      invitationId: 'somePaymentInvitaitonId',
      amount: '123',
      status: 'payable',
    }
    expect(expectedValue).toEqual(resultValue)
    // #endregion

    // #region active payment invitation + no payment + inactive paper
    paymentInvitation = {
      id: 'somePaymentInvitaitonId',
      content: { amount: { value: '123' } },
    }
    payments = []
    isPaperActive = () => false
    resultValue = await getPaymentStatus(paymentInvitation, payments, isPaperActive)
    expectedValue = null
    expect(expectedValue).toEqual(resultValue)
    // #endregion

    // #region active payment invitation + paid
    paymentInvitation = {
      id: 'somePaymentInvitaitonId',
      content: { amount: { value: '123' } },
    }
    payments = [{ status: 'paid' }]
    isPaperActive = undefined
    resultValue = await getPaymentStatus(paymentInvitation, payments, isPaperActive)
    expectedValue = {
      invitationId: 'somePaymentInvitaitonId',
      amount: '123',
      status: 'paid',
      payment: { status: 'paid' },
    }
    expect(expectedValue).toEqual(resultValue)
    // #endregion

    // #region active payment invitation + waived
    paymentInvitation = {
      id: 'somePaymentInvitaitonId',
      content: { amount: { value: '123' } },
    }
    payments = [{ status: 'waived' }]
    isPaperActive = undefined
    resultValue = await getPaymentStatus(paymentInvitation, payments, isPaperActive)
    expectedValue = {
      invitationId: 'somePaymentInvitaitonId',
      amount: '123',
      status: 'waived',
      payment: { status: 'waived' },
    }
    expect(expectedValue).toEqual(resultValue)
    // #endregion

    // #region active payment invitation + pending
    paymentInvitation = {
      id: 'somePaymentInvitaitonId',
      content: { amount: { value: '123' } },
    }
    payments = [{ status: 'pending' }]
    isPaperActive = undefined
    resultValue = await getPaymentStatus(paymentInvitation, payments, isPaperActive)
    expectedValue = {
      invitationId: 'somePaymentInvitaitonId',
      amount: '123',
      status: 'inProgressCancelable',
      payment: { status: 'pending' },
    }
    expect(expectedValue).toEqual(resultValue)
    // #endregion

    // #region active payment invitation + disputed
    paymentInvitation = {
      id: 'somePaymentInvitaitonId',
      content: { amount: { value: '123' } },
    }
    payments = [{ status: 'disputed' }]
    isPaperActive = undefined
    resultValue = await getPaymentStatus(paymentInvitation, payments, isPaperActive)
    expectedValue = {
      invitationId: 'somePaymentInvitaitonId',
      amount: '123',
      status: 'disputed',
    }
    expect(expectedValue).toEqual(resultValue)
    // #endregion

    // #region active payment invitation + refunded
    paymentInvitation = {
      id: 'somePaymentInvitaitonId',
      content: { amount: { value: '123' } },
    }
    payments = [{ status: 'refunded' }]
    isPaperActive = undefined
    resultValue = await getPaymentStatus(paymentInvitation, payments, isPaperActive)
    expectedValue = {
      invitationId: 'somePaymentInvitaitonId',
      amount: '123',
      status: 'refunded',
    }
    expect(expectedValue).toEqual(resultValue)
    // #endregion
  })

  test('returns plain text label in getTokenObjects', () => {
    const notes = [
      {
        id: 'some note',
        forum: 'some note',
        version: 2,
        content: {
          title: { value: 'xss<img src=x onerror=alert(123)>test' },
          keywords: { value: ['<b>keyword</b>'] },
          authors: { value: ['Author'] },
          authorids: { value: ['~Author1'] },
        },
      },
    ]

    expect(getTokenObjects(notes, 'img').map((t) => t.label)).toEqual(['img']) // no more <
    expect(getTokenObjects(notes, 'key').map((t) => t.label)).toEqual(['<b>keyword</b>'])
  })

  describe('getCurrentInstitutionName', () => {
    const currentYear = new Date().getFullYear()
    const mit = { start: 2024, end: null, institution: { name: 'MIT', domain: 'mit.edu' } }
    const stanford = {
      start: 2019,
      end: null,
      institution: { name: 'Stanford', domain: 'stanford.edu' },
    }
    const independent = {
      position: 'Independent Researcher',
      start: 2025,
      end: null,
      institution: { name: 'Independent', domain: 'independent-researcher.org' },
    }

    test('skip an independent researcher position listed first', () => {
      expect(getCurrentInstitutionName([independent, mit])).toEqual('MIT')
    })

    test('return the current position with the latest start year, whatever the order', () => {
      expect(getCurrentInstitutionName([stanford, mit])).toEqual('MIT')
      expect(getCurrentInstitutionName([mit, stanford])).toEqual('MIT')
    })

    test('skip positions that have ended', () => {
      expect(getCurrentInstitutionName([{ ...mit, end: 2020 }, stanford])).toEqual('Stanford')
      expect(getCurrentInstitutionName([{ ...mit, end: currentYear }, stanford])).toEqual(
        'MIT'
      )
      expect(
        getCurrentInstitutionName([{ ...mit, end: `${currentYear - 1}` }, stanford])
      ).toEqual('Stanford')
    })

    test('return undefined when there is no current institution', () => {
      expect(getCurrentInstitutionName([independent])).toBeUndefined()
      expect(getCurrentInstitutionName([{ ...mit, end: 2020 }])).toBeUndefined()
      expect(getCurrentInstitutionName([])).toBeUndefined()
      expect(getCurrentInstitutionName(undefined)).toBeUndefined()
    })
  })
})
