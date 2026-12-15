import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import ProfileSearchWithInstitutionWidget from '../components/EditorComponents/ProfileSearchWithInstitutionWidget'
import api from '../lib/api-client'
import { renderWithEditorComponentContext, reRenderWithEditorComponentContext } from './util'
import '@testing-library/jest-dom'

jest.mock('nanoid', () => ({ nanoid: () => 'some id' }))
jest.mock('../hooks/useUser', () => () => ({
  user: { profile: { id: '~test_id1' } },
  accessToken: 'test token',
}))

global.$ = jest.fn(() => ({
  tooltip: jest.fn(),
}))
global.promptError = jest.fn()

describe('ProfileSearchWithInstitutionWidget', () => {
  test('add current user to author list (no institution)', async () => {
    const apiPost = jest.fn(() =>
      Promise.resolve({
        profiles: [
          {
            id: '~test_id1',
            content: {
              names: [{ fullname: 'Test First Test Last', username: '~test_id1' }],
              preferredEmail: 'test@email.com',
              history: [],
            },
          },
        ],
      })
    )
    api.post = apiPost
    const onChange = jest.fn()
    const providerProps = {
      value: {
        field: {
          authors: {
            value: {
              param: {
                type: 'author{}',
                properties: {
                  fullname: {
                    param: {
                      type: 'string',
                    },
                  },
                  username: {
                    param: {
                      type: 'string',
                    },
                  },
                  institutions: {
                    param: {
                      type: 'object{}',
                      properties: {
                        name: { param: { type: 'string' } },
                        domain: { param: { type: 'string' } },
                        country: { param: { type: 'string' } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        onChange,
      },
    }

    renderWithEditorComponentContext(<ProfileSearchWithInstitutionWidget />, providerProps)

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({
          value: [
            {
              username: '~test_id1',
              fullname: 'Test First Test Last',
              institutions: [],
            },
          ],
        })
      )
    })
  })

  test('add current user to author list (no current institution)', async () => {
    const apiPost = jest.fn(() =>
      Promise.resolve({
        profiles: [
          {
            id: '~test_id1',
            content: {
              names: [{ fullname: 'Test First Test Last', username: '~test_id1' }],
              preferredEmail: 'test@email.com',
              history: [
                {
                  start: 2000,
                  end: 2000,
                  institution: {
                    name: 'Another Test Institution',
                    domain: 'another.test.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 1999,
                  end: 1999,
                  institution: {
                    name: 'Test Institution',
                    domain: 'test.edu',
                    country: 'TC',
                  },
                },
              ],
            },
          },
        ],
      })
    )
    api.post = apiPost
    const onChange = jest.fn()
    const providerProps = {
      value: {
        field: {
          authors: {
            value: {
              param: {
                type: 'author{}',
                properties: {
                  fullname: {
                    param: {
                      type: 'string',
                    },
                  },
                  username: {
                    param: {
                      type: 'string',
                    },
                  },
                  institutions: {
                    param: {
                      type: 'object{}',
                      properties: {
                        name: { param: { type: 'string' } },
                        domain: { param: { type: 'string' } },
                        country: { param: { type: 'string' } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        onChange,
      },
    }

    renderWithEditorComponentContext(<ProfileSearchWithInstitutionWidget />, providerProps)

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({
          value: [
            {
              username: '~test_id1',
              fullname: 'Test First Test Last',
              institutions: [
                {
                  country: 'TC',
                  domain: 'another.test.edu',
                  name: 'Another Test Institution',
                },
              ],
            },
          ],
        })
      )
    })
  })

  test('add current user to author list (1 current institution)', async () => {
    const apiPost = jest.fn(() =>
      Promise.resolve({
        profiles: [
          {
            id: '~test_id1',
            content: {
              names: [{ fullname: 'Test First Test Last', username: '~test_id1' }],
              preferredEmail: 'test@email.com',
              history: [
                {
                  start: null,
                  end: null,
                  institution: {
                    name: 'Test Institution',
                    domain: 'test.edu',
                    country: 'TC',
                  },
                },
              ],
            },
          },
        ],
      })
    )
    api.post = apiPost
    const onChange = jest.fn()
    const providerProps = {
      value: {
        field: {
          authors: {
            value: {
              param: {
                type: 'author{}',
                properties: {
                  fullname: {
                    param: {
                      type: 'string',
                    },
                  },
                  username: {
                    param: {
                      type: 'string',
                    },
                  },
                  institutions: {
                    param: {
                      type: 'object{}',
                      properties: {
                        name: { param: { type: 'string' } },
                        domain: { param: { type: 'string' } },
                        country: { param: { type: 'string' } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        onChange,
      },
    }

    renderWithEditorComponentContext(<ProfileSearchWithInstitutionWidget />, providerProps)

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({
          value: [
            {
              fullname: 'Test First Test Last',
              institutions: [{ country: 'TC', domain: 'test.edu', name: 'Test Institution' }],
              username: '~test_id1',
            },
          ],
        })
      )
    })
  })

  test('add current user to author list (multiple current institution)', async () => {
    const currentYear = new Date().getFullYear()
    const apiPost = jest.fn(() =>
      Promise.resolve({
        profiles: [
          {
            id: '~test_id1',
            content: {
              names: [{ fullname: 'Test First Test Last', username: '~test_id1' }],
              preferredEmail: 'test@email.com',
              history: [
                {
                  start: 1999,
                  end: null,
                  institution: {
                    name: 'Test Institution',
                    domain: 'test.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 2000,
                  end: currentYear + 1,
                  institution: {
                    name: 'Another Test Institution',
                    domain: 'another.test.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 1999,
                  end: currentYear + 1,
                  institution: {
                    name: 'Yet Another Test Institution',
                    domain: 'yet.another.test.edu',
                    country: 'TC',
                  },
                },
              ],
            },
          },
        ],
      })
    )
    api.post = apiPost
    const onChange = jest.fn()
    const providerProps = {
      value: {
        field: {
          authors: {
            value: {
              param: {
                type: 'author{}',
                properties: {
                  fullname: {
                    param: {
                      type: 'string',
                    },
                  },
                  username: {
                    param: {
                      type: 'string',
                    },
                  },
                  institutions: {
                    param: {
                      type: 'object{}',
                      properties: {
                        name: { param: { type: 'string' } },
                        domain: { param: { type: 'string' } },
                        country: { param: { type: 'string' } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        onChange,
      },
    }

    renderWithEditorComponentContext(<ProfileSearchWithInstitutionWidget />, providerProps)

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({
          value: [
            {
              username: '~test_id1',
              fullname: 'Test First Test Last',
              institutions: [{ country: 'TC', domain: 'test.edu', name: 'Test Institution' }], // only the first institution is added
            },
          ],
        })
      )
    })
  })

  test('add current user to author list (multiple current institution but invitation does not request institution)', async () => {
    const currentYear = new Date().getFullYear()
    const apiPost = jest.fn(() =>
      Promise.resolve({
        profiles: [
          {
            id: '~test_id1',
            content: {
              names: [{ fullname: 'Test First Test Last', username: '~test_id1' }],
              preferredEmail: 'test@email.com',
              history: [
                {
                  start: 1999,
                  end: null,
                  institution: {
                    name: 'Test Institution',
                    domain: 'test.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 2000,
                  end: currentYear + 1,
                  institution: {
                    name: 'Another Test Institution',
                    domain: 'another.test.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 1999,
                  end: currentYear + 1,
                  institution: {
                    name: 'Yet Another Test Institution',
                    domain: 'yet.another.test.edu',
                    country: 'TC',
                  },
                },
              ],
            },
          },
        ],
      })
    )
    api.post = apiPost
    const onChange = jest.fn()
    const providerProps = {
      value: {
        field: {
          authors: {
            value: {
              param: {
                type: 'author{}',
                properties: {
                  fullname: {
                    param: {
                      type: 'string',
                    },
                  },
                  username: {
                    param: {
                      type: 'string',
                    },
                  },
                  institutions: undefined, // institution is not requested
                },
              },
            },
          },
        },
        onChange,
      },
    }

    renderWithEditorComponentContext(<ProfileSearchWithInstitutionWidget />, providerProps)

    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({
          value: [
            {
              username: '~test_id1',
              fullname: 'Test First Test Last',
            },
          ],
        })
      )
    })
  })

  test('show added author (no institution)', async () => {
    const apiPost = jest.fn(() =>
      Promise.resolve({
        profiles: [
          {
            id: '~test_id1',
            content: {
              names: [{ fullname: 'Test First Test Last', username: '~test_id1' }],
              preferredEmail: 'test@email.com',
              history: [],
            },
          },
        ],
      })
    )
    api.post = apiPost
    const onChange = jest.fn()
    const providerProps = {
      value: {
        field: {
          authors: {
            value: {
              param: {
                type: 'author{}',
                properties: {
                  fullname: {
                    param: {
                      type: 'string',
                    },
                  },
                  username: {
                    param: {
                      type: 'string',
                    },
                  },
                  institutions: {
                    param: {
                      type: 'object{}',
                      properties: {
                        name: { param: { type: 'string' } },
                        domain: { param: { type: 'string' } },
                        country: { param: { type: 'string' } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        value: [
          {
            username: '~test_id1',
            fullname: 'Test First Test Last',
            institutions: [],
          },
        ],
        onChange,
      },
    }

    renderWithEditorComponentContext(<ProfileSearchWithInstitutionWidget />, providerProps)

    await waitFor(() => {
      // show name
      expect(screen.getByText('Test First Test Last')).toBeInTheDocument()
      // show tilde id as tooltip
      expect(screen.getByText('Test First Test Last')).toHaveAttribute(
        'data-original-title',
        '~test_id1'
      )
      // show link to profile page
      expect(screen.getByText('Test First Test Last')).toHaveAttribute(
        'href',
        '/profile?id=~test_id1'
      )
      // show remove button
      expect(screen.getByRole('button', { name: 'remove' })).toBeInTheDocument()
      // dropdown show no institution
      expect(screen.getByRole('button', { name: 'No Institution' })).toBeInTheDocument()
    })
  })

  test('show added author (no current institution)', async () => {
    const apiPost = jest.fn(() =>
      Promise.resolve({
        profiles: [
          {
            id: '~test_id1',
            content: {
              names: [{ fullname: 'Test First Test Last', username: '~test_id1' }],
              preferredEmail: 'test@email.com',
              history: [
                {
                  start: 2000,
                  end: 2000,
                  institution: {
                    name: 'Another Test Institution',
                    domain: 'another.test.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 1999,
                  end: 1999,
                  institution: {
                    name: 'Test Institution',
                    domain: 'test.edu',
                    country: 'TC',
                  },
                },
              ],
            },
          },
        ],
      })
    )
    api.post = apiPost
    const onChange = jest.fn()
    const providerProps = {
      value: {
        field: {
          authors: {
            value: {
              param: {
                type: 'author{}',
                properties: {
                  fullname: {
                    param: {
                      type: 'string',
                    },
                  },
                  username: {
                    param: {
                      type: 'string',
                    },
                  },
                  institutions: {
                    param: {
                      type: 'object{}',
                      properties: {
                        name: { param: { type: 'string' } },
                        domain: { param: { type: 'string' } },
                        country: { param: { type: 'string' } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        value: [
          {
            username: '~test_id1',
            fullname: 'Test First Test Last',
            institutions: [],
          },
        ],
        onChange,
      },
    }

    renderWithEditorComponentContext(<ProfileSearchWithInstitutionWidget />, providerProps)

    await waitFor(() => {
      // show name
      expect(screen.getByText('Test First Test Last')).toBeInTheDocument()
      // show tilde id as tooltip
      expect(screen.getByText('Test First Test Last')).toHaveAttribute(
        'data-original-title',
        '~test_id1'
      )
      // show link to profile page
      expect(screen.getByText('Test First Test Last')).toHaveAttribute(
        'href',
        '/profile?id=~test_id1'
      )
      // show remove button
      expect(screen.getByRole('button', { name: 'remove' })).toBeInTheDocument()
      // expand dropdown to show both options
      expect(screen.getByRole('button', { name: 'Add Institution' })).toBeInTheDocument()
      // dropdown show both institutions
      userEvent.click(screen.getByRole('button', { name: 'Add Institution' }))
      expect(
        screen.getByRole('checkbox', { name: 'Test Institution (test.edu) - TC' })
      ).not.toBeChecked()
      expect(
        screen.getByRole('checkbox', {
          name: 'Another Test Institution (another.test.edu) - TC',
        })
      ).not.toBeChecked()
    })
  })

  test('show added author (1 current institution)', async () => {
    const apiPost = jest.fn(() =>
      Promise.resolve({
        profiles: [
          {
            id: '~test_id1',
            content: {
              names: [{ fullname: 'Test First Test Last', username: '~test_id1' }],
              preferredEmail: 'test@email.com',
              history: [
                {
                  start: null,
                  end: null,
                  institution: {
                    name: 'Test Institution',
                    domain: 'test.edu',
                    country: 'TC',
                  },
                },
              ],
            },
          },
        ],
      })
    )
    api.post = apiPost
    const onChange = jest.fn()
    const providerProps = {
      value: {
        field: {
          authors: {
            value: {
              param: {
                type: 'author{}',
                properties: {
                  fullname: {
                    param: {
                      type: 'string',
                    },
                  },
                  username: {
                    param: {
                      type: 'string',
                    },
                  },
                  institutions: {
                    param: {
                      type: 'object{}',
                      properties: {
                        name: { param: { type: 'string' } },
                        domain: { param: { type: 'string' } },
                        country: { param: { type: 'string' } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        value: [
          {
            username: '~test_id1',
            fullname: 'Test First Test Last',
            institutions: [
              {
                name: 'Test Institution',
                domain: 'test.edu',
                country: 'TC',
              },
            ],
          },
        ],
        onChange,
      },
    }

    renderWithEditorComponentContext(<ProfileSearchWithInstitutionWidget />, providerProps)

    await waitFor(() => {
      // show name
      expect(screen.getByText('Test First Test Last')).toBeInTheDocument()
      // show tilde id as tooltip
      expect(screen.getByText('Test First Test Last')).toHaveAttribute(
        'data-original-title',
        '~test_id1'
      )
      // show link to profile page
      expect(screen.getByText('Test First Test Last')).toHaveAttribute(
        'href',
        '/profile?id=~test_id1'
      )
      // show remove button
      expect(screen.getByRole('button', { name: 'remove' })).toBeInTheDocument()
      // dropdown show the 1 institution added
      expect(screen.getByRole('button', { name: '1 Institution added' })).toBeInTheDocument()
      // expand dropdown to show the institution checked
      userEvent.click(screen.getByRole('button', { name: '1 Institution added' }))
      expect(
        screen.getByRole('checkbox', { name: 'Test Institution (test.edu) - TC' })
      ).toBeChecked()
    })
  })

  test('show added author (multiple institution, selected 1)', async () => {
    const currentYear = new Date().getFullYear()
    const apiPost = jest.fn(() =>
      Promise.resolve({
        profiles: [
          {
            id: '~test_id1',
            content: {
              names: [{ fullname: 'Test First Test Last', username: '~test_id1' }],
              preferredEmail: 'test@email.com',
              history: [
                {
                  start: 1999,
                  end: null,
                  institution: {
                    name: 'Test Institution',
                    domain: 'test.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 2000,
                  end: currentYear + 1,
                  institution: {
                    name: 'Another Test Institution',
                    domain: 'another.test.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 1999,
                  end: currentYear - 1,
                  institution: {
                    name: 'Non Current Institution',
                    domain: 'not.current.test.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 1999,
                  end: currentYear + 1,
                  institution: {
                    name: 'Yet Another Test Institution',
                    domain: 'yet.another.test.edu',
                    country: 'TC',
                  },
                },
              ],
            },
          },
        ],
      })
    )
    api.post = apiPost
    const onChange = jest.fn()
    const clearError = jest.fn()
    const providerProps = {
      value: {
        field: {
          authors: {
            value: {
              param: {
                type: 'author{}',
                properties: {
                  fullname: {
                    param: {
                      type: 'string',
                    },
                  },
                  username: {
                    param: {
                      type: 'string',
                    },
                  },
                  institutions: {
                    param: {
                      type: 'object{}',
                      properties: {
                        name: { param: { type: 'string' } },
                        domain: { param: { type: 'string' } },
                        country: { param: { type: 'string' } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        value: [
          {
            username: '~test_id1',
            fullname: 'Test First Test Last',
            institutions: [
              {
                name: 'Test Institution',
                domain: 'test.edu',
                country: 'TC',
              },
            ],
          },
        ],
        onChange,
        clearError,
      },
    }

    renderWithEditorComponentContext(<ProfileSearchWithInstitutionWidget />, providerProps)

    await waitFor(() => {
      // show name
      expect(screen.getByText('Test First Test Last')).toBeInTheDocument()
      // show tilde id as tooltip
      expect(screen.getByText('Test First Test Last')).toHaveAttribute(
        'data-original-title',
        '~test_id1'
      )
      // show link to profile page
      expect(screen.getByText('Test First Test Last')).toHaveAttribute(
        'href',
        '/profile?id=~test_id1'
      )
      // show remove button
      expect(screen.getByRole('button', { name: 'remove' })).toBeInTheDocument()
      // dropdown show the 1 institution added
      expect(screen.getByRole('button', { name: '1 Institution added' })).toBeInTheDocument()
    })
    // expand dropdown to show all options
    await userEvent.click(screen.getByRole('button', { name: '1 Institution added' }))
    await waitFor(() => {
      expect(screen.getAllByRole('checkbox').length).toBe(5) // all options, current or not current
      expect(
        screen.getByRole('checkbox', { name: 'Test Institution (test.edu) - TC' })
      ).toBeChecked()
      expect(
        screen.getByRole('checkbox', {
          name: 'Another Test Institution (another.test.edu) - TC',
        })
      ).not.toBeChecked()
      expect(
        screen.getByRole('checkbox', {
          name: 'Yet Another Test Institution (yet.another.test.edu) - TC',
        })
      ).not.toBeChecked()
      expect(
        screen.getByRole('checkbox', {
          name: 'Non Current Institution (not.current.test.edu) - TC',
        })
      ).not.toBeChecked()
    })

    // check another institution
    await userEvent.click(
      screen.getByRole('checkbox', {
        name: 'Another Test Institution (another.test.edu) - TC',
      })
    )
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({
          value: [
            {
              username: '~test_id1',
              fullname: 'Test First Test Last',
              institutions: [
                {
                  name: 'Test Institution',
                  domain: 'test.edu',
                  country: 'TC',
                },
                {
                  name: 'Another Test Institution',
                  domain: 'another.test.edu',
                  country: 'TC',
                },
              ],
            },
          ],
        })
      )
      expect(clearError).toHaveBeenCalled() // clear error when change institution
    })

    // check all
    await userEvent.click(screen.getByRole('checkbox', { name: 'Select All' }))
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({
          value: [
            {
              username: '~test_id1',
              fullname: 'Test First Test Last',
              institutions: [
                {
                  name: 'Test Institution',
                  domain: 'test.edu',
                  country: 'TC',
                },
                {
                  name: 'Another Test Institution',
                  domain: 'another.test.edu',
                  country: 'TC',
                },
                {
                  name: 'Non Current Institution',
                  domain: 'not.current.test.edu',
                  country: 'TC',
                },
                {
                  name: 'Yet Another Test Institution',
                  domain: 'yet.another.test.edu',
                  country: 'TC',
                },
              ],
            },
          ],
        })
      )
    })

    // uncheck selected institution
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Test Institution (test.edu) - TC' })
    )
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({
          value: [
            {
              username: '~test_id1',
              fullname: 'Test First Test Last',
              institutions: [
                {
                  name: 'Another Test Institution',
                  domain: 'another.test.edu',
                  country: 'TC',
                },
                {
                  name: 'Non Current Institution',
                  domain: 'not.current.test.edu',
                  country: 'TC',
                },
                {
                  name: 'Yet Another Test Institution',
                  domain: 'yet.another.test.edu',
                  country: 'TC',
                },
              ],
            },
          ],
        })
      )
    })
  })

  test('show added author (multiple institution, not matching profile)', async () => {
    const apiPost = jest.fn(() =>
      Promise.resolve({
        profiles: [
          {
            id: '~test_id1',
            content: {
              names: [{ fullname: 'Test First Test Last', username: '~test_id1' }],
              preferredEmail: 'test@email.com',
              history: [
                {
                  start: 1999,
                  end: null,
                  institution: {
                    name: 'Test Institution',
                    domain: 'test.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 1999,
                  end: null,
                  institution: {
                    name: 'Another Test Institution',
                    domain: 'another.test.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 1999,
                  end: null,
                  institution: {
                    name: 'Yet Another Test Institution',
                    domain: 'yet.another.test.edu',
                    country: 'TC',
                  },
                },
              ],
            },
          },
        ],
      })
    )
    api.post = apiPost
    const onChange = jest.fn()
    const providerProps = {
      value: {
        field: {
          authors: {
            value: {
              param: {
                type: 'author{}',
                properties: {
                  fullname: { param: { type: 'string' } },
                  username: { param: { type: 'string' } },
                  institutions: {
                    param: {
                      type: 'object{}',
                      properties: {
                        name: { param: { type: 'string' } },
                        domain: { param: { type: 'string' } },
                        country: { param: { type: 'string' } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        value: [
          {
            username: '~test_id1',
            fullname: 'Test First Test Last',
            institutions: [
              // name changed in profile
              { name: 'Old Test Institution', domain: 'test.edu', country: 'TC' },
              // country added in profile
              { name: 'Another Test Institution', domain: 'another.test.edu' },
              // removed from profile
              { name: 'Non existing Institution', domain: 'non.existing', country: 'TC' },
              {
                name: 'Yet Another Test Institution',
                domain: 'yet.another.test.edu',
                country: 'TC',
              },
            ],
          },
        ],
        onChange,
      },
    }

    renderWithEditorComponentContext(<ProfileSearchWithInstitutionWidget />, providerProps)

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '4 Institutions added' })).toBeInTheDocument()
    })
    await userEvent.click(screen.getByRole('button', { name: '4 Institutions added' }))

    // institutions which do not match profile are still selected and are shown in red
    expect(screen.getAllByRole('checkbox').length).toBe(7)
    expect(
      screen.getByRole('checkbox', { name: 'Old Test Institution (test.edu) - TC' })
    ).toBeChecked()
    expect(screen.getByText('Old Test Institution (test.edu) - TC')).toHaveClass(
      'invalidValue'
    )
    expect(
      screen.getByRole('checkbox', { name: 'Non existing Institution (non.existing) - TC' })
    ).toBeChecked()
    expect(screen.getByText('Non existing Institution (non.existing) - TC')).toHaveClass(
      'invalidValue'
    )
    // same name and domain as the institution in profile but no country
    expect(
      screen.getByRole('checkbox', { name: 'Another Test Institution (another.test.edu)' })
    ).toBeChecked()
    expect(screen.getByText('Another Test Institution (another.test.edu)')).toHaveClass(
      'invalidValue'
    )
    expect(
      screen.getByRole('checkbox', {
        name: 'Another Test Institution (another.test.edu) - TC',
      })
    ).not.toBeChecked()
    expect(
      screen.getByText('Another Test Institution (another.test.edu) - TC')
    ).not.toHaveClass('invalidValue')
    // institutions in profile
    expect(
      screen.getByRole('checkbox', { name: 'Test Institution (test.edu) - TC' })
    ).not.toBeChecked()
    expect(screen.getByText('Test Institution (test.edu) - TC')).not.toHaveClass(
      'invalidValue'
    )
    expect(
      screen.getByRole('checkbox', {
        name: 'Yet Another Test Institution (yet.another.test.edu) - TC',
      })
    ).toBeChecked()
    expect(
      screen.getByText('Yet Another Test Institution (yet.another.test.edu) - TC')
    ).not.toHaveClass('invalidValue')

    // replace the renamed institution with the one in profile
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Old Test Institution (test.edu) - TC' })
    )
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Test Institution (test.edu) - TC' })
    )
    await waitFor(() => {
      expect(onChange).toHaveBeenLastCalledWith(
        expect.objectContaining({
          value: [
            {
              username: '~test_id1',
              fullname: 'Test First Test Last',
              institutions: [
                { name: 'Another Test Institution', domain: 'another.test.edu' },
                { name: 'Non existing Institution', domain: 'non.existing', country: 'TC' },
                { name: 'Test Institution', domain: 'test.edu', country: 'TC' },
                {
                  name: 'Yet Another Test Institution',
                  domain: 'yet.another.test.edu',
                  country: 'TC',
                },
              ],
            },
          ],
        })
      )
    })
  })

  test('show added author (1 institution, matching profile history)', async () => {
    const apiPost = jest.fn(() =>
      Promise.resolve({
        profiles: [
          {
            id: '~test_id1',
            content: {
              names: [{ fullname: 'Test First Test Last', username: '~test_id1' }],
              preferredEmail: 'test@email.com',
              history: [
                {
                  start: 2000,
                  end: null,
                  institution: {
                    name: 'Test Institution',
                    domain: 'test.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 1999,
                  end: 2000,
                  institution: {
                    name: 'Test Institution',
                    domain: 'test.edu',
                  },
                },
              ],
            },
          },
        ],
      })
    )
    api.post = apiPost
    const onChange = jest.fn()
    const providerProps = {
      value: {
        field: {
          authors: {
            value: {
              param: {
                type: 'author{}',
                properties: {
                  fullname: { param: { type: 'string' } },
                  username: { param: { type: 'string' } },
                  institutions: {
                    param: {
                      type: 'object{}',
                      properties: {
                        name: { param: { type: 'string' } },
                        domain: { param: { type: 'string' } },
                        country: { param: { type: 'string' } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        value: [
          {
            username: '~test_id1',
            fullname: 'Test First Test Last',
            // matches the second history of profile
            institutions: [{ name: 'Test Institution', domain: 'test.edu' }],
          },
          {
            // profile is not returned
            username: '~test_id2',
            fullname: 'Another First Another Last',
            institutions: [
              { name: 'Another User Institution', domain: 'another.edu', country: 'TC' },
            ],
          },
        ],
        onChange,
      },
    }

    renderWithEditorComponentContext(<ProfileSearchWithInstitutionWidget />, providerProps)

    await waitFor(() => {
      expect(screen.getAllByRole('button', { name: '1 Institution added' }).length).toBe(2)
    })

    // no institution is shown in red
    expect(screen.getAllByRole('checkbox').length).toBe(5)
    expect(screen.getByRole('checkbox', { name: 'Test Institution (test.edu)' })).toBeChecked()
    expect(screen.getByText('Test Institution (test.edu)')).not.toHaveClass('invalidValue')
    expect(
      screen.getByRole('checkbox', { name: 'Test Institution (test.edu) - TC' })
    ).not.toBeChecked()
    expect(
      screen.getByRole('checkbox', { name: 'Another User Institution (another.edu) - TC' })
    ).toBeChecked()
    expect(screen.getByText('Another User Institution (another.edu) - TC')).not.toHaveClass(
      'invalidValue'
    )

    // institutions are not changed when authors are reordered
    await userEvent.click(screen.getByRole('button', { name: 'arrow-right' }))
    await waitFor(() => {
      expect(onChange).toHaveBeenLastCalledWith(
        expect.objectContaining({
          value: [
            {
              username: '~test_id2',
              fullname: 'Another First Another Last',
              institutions: [
                { name: 'Another User Institution', domain: 'another.edu', country: 'TC' },
              ],
            },
            {
              username: '~test_id1',
              fullname: 'Test First Test Last',
              institutions: [{ name: 'Test Institution', domain: 'test.edu' }],
            },
          ],
        })
      )
    })
  })

  test('show added author (multiple current institution but invitation does not request institution)', async () => {
    const currentYear = new Date().getFullYear()
    const apiPost = jest.fn(() =>
      Promise.resolve({
        profiles: [
          {
            id: '~test_id1',
            content: {
              names: [{ fullname: 'Test First Test Last', username: '~test_id1' }],
              preferredEmail: 'test@email.com',
              history: [
                {
                  start: 1999,
                  end: null,
                  institution: {
                    name: 'Test Institution',
                    domain: 'test.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 2000,
                  end: currentYear + 1,
                  institution: {
                    name: 'Another Test Institution',
                    domain: 'another.test.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 1999,
                  end: currentYear - 1,
                  institution: {
                    name: 'Non Current Institution',
                    domain: 'not.current.test.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 1999,
                  end: currentYear + 1,
                  institution: {
                    name: 'Yet Another Test Institution',
                    domain: 'yet.another.test.edu',
                    country: 'TC',
                  },
                },
              ],
            },
          },
        ],
      })
    )
    api.post = apiPost
    const onChange = jest.fn()
    const providerProps = {
      value: {
        field: {
          authors: {
            value: {
              param: {
                type: 'author{}',
                properties: {
                  fullname: {
                    param: {
                      type: 'string',
                    },
                  },
                  username: {
                    param: {
                      type: 'string',
                    },
                  },
                },
              },
            },
          },
        },
        value: [
          {
            username: '~test_id1',
            fullname: 'Test First Test Last',
          },
        ],
        onChange,
      },
    }

    renderWithEditorComponentContext(<ProfileSearchWithInstitutionWidget />, providerProps)

    await waitFor(() => {
      // show name
      expect(screen.getByText('Test First Test Last')).toBeInTheDocument()
      // show tilde id as tooltip
      expect(screen.getByText('Test First Test Last')).toHaveAttribute(
        'data-original-title',
        '~test_id1'
      )
      // show link to profile page
      expect(screen.getByText('Test First Test Last')).toHaveAttribute(
        'href',
        '/profile?id=~test_id1'
      )
      // show remove button
      expect(screen.getByRole('button', { name: 'remove' })).toBeInTheDocument()
      // no invitation info
      expect(
        screen.queryByRole('button', { name: '1 Institution added' })
      ).not.toBeInTheDocument()
    })
  })

  test('allow reorder only (no institution)', async () => {
    const apiPost = jest.fn(() =>
      Promise.resolve({
        profiles: [
          {
            id: '~test_id1',
            content: {
              names: [{ fullname: 'Test First Test Last', username: '~test_id1' }],
              preferredEmail: 'test@email.com',
              history: [
                {
                  start: 1999,
                  end: null,
                  institution: {
                    name: 'Test Institution',
                    domain: 'test.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 2000,
                  end: 2000,
                  institution: {
                    name: 'Another Test Institution',
                    domain: 'another.test.edu',
                    country: 'TC',
                  },
                },
              ],
            },
          },
          {
            id: '~test_id2',
            content: {
              names: [{ fullname: 'Another First Another Last', username: '~test_id2' }],
              preferredEmail: 'another@email.com',
              history: [
                {
                  start: 1999,
                  end: null,
                  institution: {
                    name: 'Another User Institution',
                    domain: 'another.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 2000,
                  end: null,
                  institution: {
                    name: 'Another User Another Institution',
                    domain: 'another.user.test.edu',
                    country: 'TC',
                  },
                },
              ],
            },
          },
        ],
      })
    )
    api.post = apiPost
    const onChange = jest.fn()
    const clearError = jest.fn()
    const providerProps = {
      value: {
        field: {
          authors: {
            value: [
              {
                username: '~test_id1',
                fullname: 'Test First Test Last',
              },
              {
                username: '~test_id2',
                fullname: 'Another First Another Last',
              },
            ],
          },
        },
        onChange,
        clearError,
        value: [
          // value from existing note
          {
            username: '~test_id1',
            fullname: 'Test First Test Last',
          },
          {
            username: '~test_id2',
            fullname: 'Another First Another Last',
          },
        ],
      },
    }

    renderWithEditorComponentContext(<ProfileSearchWithInstitutionWidget />, providerProps)

    await waitFor(() => {
      // show name and reorder button only
      expect(screen.getByText('Test First Test Last')).toBeInTheDocument()
      expect(screen.getByText('Another First Another Last')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'arrow-right' })).toBeInTheDocument()

      expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'remove' })).not.toBeInTheDocument()
      expect(screen.queryByText('1 Institution added')).not.toBeInTheDocument()
    })

    // update order
    await userEvent.click(screen.getByRole('button', { name: 'arrow-right' }))
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({
          value: [
            {
              username: '~test_id2',
              fullname: 'Another First Another Last',
            },
            {
              username: '~test_id1',
              fullname: 'Test First Test Last',
            },
          ],
        })
      )
      expect(clearError).toHaveBeenCalled() // clear error when reorder
    })
  })

  test('allow reorder only (with institution)', async () => {
    const apiPost = jest.fn(() =>
      Promise.resolve({
        profiles: [
          {
            id: '~test_id1',
            content: {
              names: [{ fullname: 'Test First Test Last', username: '~test_id1' }],
              preferredEmail: 'test@email.com',
              history: [
                {
                  start: 1999,
                  end: null,
                  institution: {
                    name: 'Test Institution',
                    domain: 'test.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 2000,
                  end: 2000,
                  institution: {
                    name: 'Another Test Institution',
                    domain: 'another.test.edu',
                    country: 'TC',
                  },
                },
              ],
            },
          },
          {
            id: '~test_id2',
            content: {
              names: [{ fullname: 'Another First Another Last', username: '~test_id2' }],
              preferredEmail: 'another@email.com',
              history: [
                {
                  start: 1999,
                  end: null,
                  institution: {
                    name: 'Another User Institution',
                    domain: 'another.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 2000,
                  end: null,
                  institution: {
                    name: 'Another User Another Institution',
                    domain: 'another.user.test.edu',
                    country: 'TC',
                  },
                },
              ],
            },
          },
        ],
      })
    )
    api.post = apiPost
    const onChange = jest.fn()
    const clearError = jest.fn()
    const providerProps = {
      value: {
        field: {
          authors: {
            value: [
              {
                username: '~test_id1',
                fullname: 'Test First Test Last',
                institutions: [
                  { name: 'Non existing Institution', domain: 'non.existing', country: 'TC' },
                ],
              },
              {
                username: '~test_id2',
                fullname: 'Another First Another Last',
                institutions: [
                  {
                    name: 'Another User Institution',
                    domain: 'another.edu',
                    country: 'TC',
                  },
                  {
                    name: 'Another User Another Institution',
                    domain: 'another.user.test.edu',
                    country: 'TC',
                  },
                ],
              },
            ],
          },
        },
        onChange,
        clearError,
        value: [
          // value from existing note
          {
            username: '~test_id1',
            fullname: 'Test First Test Last',
            institutions: [
              { name: 'Non existing Institution', domain: 'non.existing', country: 'TC' },
            ],
          },
          {
            username: '~test_id2',
            fullname: 'Another First Another Last',
            institutions: [
              {
                name: 'Another User Institution',
                domain: 'another.edu',
                country: 'TC',
              },
              {
                name: 'Another User Another Institution',
                domain: 'another.user.test.edu',
                country: 'TC',
              },
            ],
          },
        ],
      },
    }

    renderWithEditorComponentContext(<ProfileSearchWithInstitutionWidget />, providerProps)

    await waitFor(() => {
      // show name and reorder button
      expect(screen.getByText('Test First Test Last')).toBeInTheDocument()
      expect(screen.getByText('Another First Another Last')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'arrow-right' })).toBeInTheDocument()

      expect(screen.queryByRole('button', { name: 'remove' })).not.toBeInTheDocument()
    })

    // institution is shown is disabled
    await waitFor(() => {
      expect(screen.getByRole('button', { name: '1 Institution added' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '2 Institutions added' })).toBeInTheDocument()
      screen.getAllByRole('checkbox').forEach((checkbox) => {
        expect(checkbox).toBeDisabled()
      })
    })

    //update order
    await userEvent.click(screen.getByRole('button', { name: 'arrow-right' }))
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({
          value: [
            {
              username: '~test_id2',
              fullname: 'Another First Another Last',
              institutions: [
                {
                  name: 'Another User Institution',
                  domain: 'another.edu',
                  country: 'TC',
                },
                {
                  name: 'Another User Another Institution',
                  domain: 'another.user.test.edu',
                  country: 'TC',
                },
              ],
            },
            {
              username: '~test_id1',
              fullname: 'Test First Test Last',
              institutions: [
                { name: 'Non existing Institution', domain: 'non.existing', country: 'TC' },
              ],
            },
          ],
        })
      )
      expect(clearError).toHaveBeenCalled()
    })
  })

  test.skip('allow reorder with institution change (elements notation)', async () => {
    const apiPost = jest.fn(() =>
      Promise.resolve({
        profiles: [
          {
            id: '~test_id1',
            content: {
              names: [{ fullname: 'Test First Test Last', username: '~test_id1' }],
              preferredEmail: 'test@email.com',
              history: [
                {
                  start: 1999,
                  end: null,
                  institution: {
                    name: 'Test Institution',
                    domain: 'test.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 2000,
                  end: 2000,
                  institution: {
                    name: 'Another Test Institution',
                    domain: 'another.test.edu',
                    country: 'TC',
                  },
                },
              ],
            },
          },
          {
            id: '~test_id2',
            content: {
              names: [{ fullname: 'Another First Another Last', username: '~test_id2' }],
              preferredEmail: 'another@email.com',
              history: [
                {
                  start: 1999,
                  end: null,
                  institution: {
                    name: 'Another User Institution',
                    domain: 'another.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 2000,
                  end: null,
                  institution: {
                    name: 'Another User Another Institution',
                    domain: 'another.user.test.edu',
                    country: 'TC',
                  },
                },
              ],
            },
          },
        ],
      })
    )
    api.post = apiPost
    const onChange = jest.fn()
    const clearError = jest.fn()
    const providerProps = {
      value: {
        field: {
          authors: {
            value: {
              param: {
                type: 'object{}',
                elements: [
                  {
                    param: {
                      type: 'object',
                      properties: {
                        fullname: 'Test First Test Last',
                        username: '~test_id1',
                        institutions: {
                          param: {
                            type: 'object{}',
                            properties: {
                              name: { param: { type: 'string' } },
                              domain: { param: { type: 'string' } },
                              country: { param: { type: 'string' } },
                            },
                          },
                        },
                      },
                    },
                  },
                  {
                    param: {
                      type: 'object',
                      properties: {
                        fullname: 'Another First Another Last',
                        username: '~test_id2',
                        institutions: {
                          param: {
                            type: 'object{}',
                            properties: {
                              name: { param: { type: 'string' } },
                              domain: { param: { type: 'string' } },
                              country: { param: { type: 'string' } },
                            },
                          },
                        },
                      },
                    },
                  },
                ],
              },
            },
          },
        },
        onChange,
        clearError,
        value: [
          // value from existing note
          {
            username: '~test_id1',
            fullname: 'Test First Test Last',
            institutions: [
              { name: 'Non existing Institution', domain: 'non.existing', country: 'TC' },
            ],
          },
          {
            username: '~test_id2',
            fullname: 'Another First Another Last',
            institutions: [
              {
                name: 'Another User Institution',
                domain: 'another.edu',
                country: 'TC',
              },
              {
                name: 'Another User Another Institution',
                domain: 'another.user.test.edu',
                country: 'TC',
              },
            ],
          },
        ],
      },
    }

    renderWithEditorComponentContext(<ProfileSearchWithInstitutionWidget />, providerProps)

    // no remove button
    await waitFor(() => {
      expect(screen.getByText('Test First Test Last')).toBeInTheDocument()
      expect(screen.getByText('Another First Another Last')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '1 Institution added' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '2 Institutions added' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'arrow-right' })).toBeInTheDocument()

      expect(screen.queryByRole('button', { name: 'remove' })).not.toBeInTheDocument()
    })

    // institution is enabled
    await waitFor(() => {
      screen.getAllByRole('checkbox').forEach((checkbox) => {
        expect(checkbox).not.toBeDisabled()
      })
    })

    // update order
    await userEvent.click(screen.getByRole('button', { name: 'arrow-right' }))
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({
          value: [
            {
              username: '~test_id2',
              fullname: 'Another First Another Last',
              institutions: [
                {
                  name: 'Another User Institution',
                  domain: 'another.edu',
                  country: 'TC',
                },
                {
                  name: 'Another User Another Institution',
                  domain: 'another.user.test.edu',
                  country: 'TC',
                },
              ],
            },
            {
              username: '~test_id1',
              fullname: 'Test First Test Last',
              institutions: [
                { name: 'Non existing Institution', domain: 'non.existing', country: 'TC' },
              ],
            },
          ],
        })
      )
      expect(clearError).toHaveBeenCalled()
    })

    // uncheck an institution from ~test_id2
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Another User Institution (another.edu)' })
    )
    await waitFor(() => {
      expect(onChange).toHaveBeenLastCalledWith(
        expect.objectContaining({
          value: [
            {
              username: '~test_id2',
              fullname: 'Another First Another Last',
              institutions: [
                {
                  name: 'Another User Another Institution',
                  domain: 'another.user.test.edu',
                  country: 'TC',
                },
              ],
            },
            {
              username: '~test_id1',
              fullname: 'Test First Test Last',
              institutions: [
                { name: 'Non existing Institution', domain: 'non.existing', country: 'TC' },
              ],
            },
          ],
        })
      )
    })
  })

  test('allow reorder with institution change ($ notation)', async () => {
    const apiPost = jest.fn(() =>
      Promise.resolve({
        profiles: [
          {
            id: '~test_id1',
            content: {
              names: [{ fullname: 'Test First Test Last', username: '~test_id1' }],
              preferredEmail: 'test@email.com',
              history: [
                {
                  start: 1999,
                  end: null,
                  institution: {
                    name: 'Test Institution',
                    domain: 'test.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 2000,
                  end: 2000,
                  institution: {
                    name: 'Another Test Institution',
                    domain: 'another.test.edu',
                    country: 'TC',
                  },
                },
              ],
            },
          },
          {
            id: '~test_id2',
            content: {
              names: [{ fullname: 'Another First Another Last', username: '~test_id2' }],
              preferredEmail: 'another@email.com',
              history: [
                {
                  start: 1999,
                  end: null,
                  institution: {
                    name: 'Another User Institution',
                    domain: 'another.edu',
                    country: 'TC',
                  },
                },
                {
                  start: 2000,
                  end: null,
                  institution: {
                    name: 'Another User Another Institution',
                    domain: 'another.user.test.edu',
                    country: 'TC',
                  },
                },
              ],
            },
          },
        ],
      })
    )
    api.post = apiPost
    const onChange = jest.fn()
    const clearError = jest.fn()
    const providerProps = {
      value: {
        field: {
          authors: {
            value: {
              param: {
                type: 'author{}',
                properties: {
                  fullname: {
                    param: {
                      type: 'string',
                      enum: ['${...{5/id}/content/authors/value/*/fullname}'],
                    },
                  },
                  username: {
                    param: {
                      type: 'string',
                      enum: ['${...{5/id}/content/authors/value/*/username}'],
                    },
                  },
                  institutions: {
                    param: {
                      type: 'object{}',
                      properties: {
                        name: {
                          param: {
                            type: 'string',
                          },
                        },
                        domain: {
                          param: {
                            type: 'string',
                          },
                        },
                        country: {
                          param: {
                            type: 'string',
                          },
                        },
                      },
                      optional: true,
                    },
                  },
                },
              },
            },
          },
        },
        onChange,
        clearError,
        value: [
          // value from existing note
          {
            username: '~test_id1',
            fullname: 'Test First Test Last',
            institutions: [
              { name: 'Non existing Institution', domain: 'non.existing', country: 'TC' },
            ],
          },
          {
            username: '~test_id2',
            fullname: 'Another First Another Last',
            institutions: [
              {
                name: 'Another User Institution',
                domain: 'another.edu',
                country: 'TC',
              },
              {
                name: 'Another User Another Institution',
                domain: 'another.user.test.edu',
                country: 'TC',
              },
            ],
          },
        ],
      },
    }

    renderWithEditorComponentContext(<ProfileSearchWithInstitutionWidget />, providerProps)

    // no remove button
    await waitFor(() => {
      expect(screen.getByText('Test First Test Last')).toBeInTheDocument()
      expect(screen.getByText('Another First Another Last')).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '1 Institution added' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: '2 Institutions added' })).toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'arrow-right' })).toBeInTheDocument()

      expect(screen.queryByRole('button', { name: 'remove' })).not.toBeInTheDocument()
    })

    // institution is enabled
    await waitFor(() => {
      screen.getAllByRole('checkbox').forEach((checkbox) => {
        expect(checkbox).not.toBeDisabled()
      })
    })

    // update order
    await userEvent.click(screen.getByRole('button', { name: 'arrow-right' }))
    await waitFor(() => {
      expect(onChange).toHaveBeenCalledWith(
        expect.objectContaining({
          value: [
            {
              username: '~test_id2',
              fullname: 'Another First Another Last',
              institutions: [
                {
                  name: 'Another User Institution',
                  domain: 'another.edu',
                  country: 'TC',
                },
                {
                  name: 'Another User Another Institution',
                  domain: 'another.user.test.edu',
                  country: 'TC',
                },
              ],
            },
            {
              username: '~test_id1',
              fullname: 'Test First Test Last',
              institutions: [
                { name: 'Non existing Institution', domain: 'non.existing', country: 'TC' },
              ],
            },
          ],
        })
      )
      expect(clearError).toHaveBeenCalled()
    })

    // uncheck an institution from ~test_id2
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Another User Institution (another.edu) - TC' })
    )
    await waitFor(() => {
      expect(onChange).toHaveBeenLastCalledWith(
        expect.objectContaining({
          value: [
            {
              username: '~test_id2',
              fullname: 'Another First Another Last',
              institutions: [
                {
                  name: 'Another User Another Institution',
                  domain: 'another.user.test.edu',
                  country: 'TC',
                },
              ],
            },
            {
              username: '~test_id1',
              fullname: 'Test First Test Last',
              institutions: [
                { name: 'Non existing Institution', domain: 'non.existing', country: 'TC' },
              ],
            },
          ],
        })
      )
    })
  })

  test('allow custom author when username regex allows email and institution does not exist', async () => {
    api.post = jest.fn(() =>
      Promise.resolve({
        profiles: [
          {
            id: '~test_id1',
            content: {
              names: [{ fullname: 'Test First Test Last', username: '~test_id1' }],
              preferredEmail: 'test@email.com',
              history: [],
            },
          },
        ],
      })
    )
    api.get = jest.fn(() => Promise.resolve({ count: 0, profiles: [] }))
    const onChange = jest.fn()
    const providerProps = {
      value: {
        field: {
          authors: {
            value: {
              param: {
                type: 'author{}',
                properties: {
                  fullname: { param: { type: 'string' } },
                  username: {
                    param: {
                      type: 'string',
                      regex: '^~\\S+$|^.+@.+$',
                    },
                  },

                  institutions: undefined,
                },
              },
            },
          },
        },
        onChange,
      },
    }

    renderWithEditorComponentContext(<ProfileSearchWithInstitutionWidget />, providerProps)

    // current user is added on mount
    await waitFor(() => expect(screen.getByText('Test First Test Last')).toBeInTheDocument())

    // a search that returns nothing
    await userEvent.type(
      screen.getByPlaceholderText('search profiles by name or OpenReview profile ID'),
      'Nonexistent Author'
    )
    await userEvent.click(screen.getByText('Search'))

    // manual entry is offered because the username regex allows email
    const manualButton = await screen.findByRole('button', {
      name: 'Manually Enter Author Info',
    })
    await userEvent.click(manualButton)

    await userEvent.type(
      screen.getByPlaceholderText('Full name of the author to add'),
      'New Author'
    )
    await userEvent.type(
      screen.getByPlaceholderText('Email of the author to add'),
      'New@Author.com'
    )
    await userEvent.click(screen.getByRole('button', { name: 'Add' }))

    await waitFor(() => {
      expect(onChange).toHaveBeenLastCalledWith(
        expect.objectContaining({
          fieldName: 'authors',
          value: expect.arrayContaining([
            { username: 'new@author.com', fullname: 'New Author' },
          ]),
        })
      )
    })
  })

  test('allow custom author when username regex allows email and institution is optional', async () => {
    api.post = jest.fn(() =>
      Promise.resolve({
        profiles: [
          {
            id: '~test_id1',
            content: {
              names: [{ fullname: 'Test First Test Last', username: '~test_id1' }],
              preferredEmail: 'test@email.com',
              history: [],
            },
          },
        ],
      })
    )
    api.get = jest.fn(() => Promise.resolve({ count: 0, profiles: [] }))
    const onChange = jest.fn()
    const providerProps = {
      value: {
        field: {
          authors: {
            value: {
              param: {
                type: 'author{}',
                properties: {
                  fullname: { param: { type: 'string' } },
                  username: {
                    param: {
                      type: 'string',
                      regex: '^~\\S+$|^.+@.+$',
                    },
                  },

                  institutions: {
                    param: {
                      type: 'object{}',
                      optional: true,
                      properties: {
                        name: { param: { type: 'string' } },
                        domain: { param: { type: 'string' } },
                        country: { param: { type: 'string' } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        onChange,
      },
    }

    renderWithEditorComponentContext(<ProfileSearchWithInstitutionWidget />, providerProps)

    // current user is added on mount
    await waitFor(() => expect(screen.getByText('Test First Test Last')).toBeInTheDocument())

    // a search that returns nothing
    await userEvent.type(
      screen.getByPlaceholderText('search profiles by name or OpenReview profile ID'),
      'Nonexistent Author'
    )
    await userEvent.click(screen.getByText('Search'))

    // manual entry is offered because the username regex allows email
    const manualButton = await screen.findByRole('button', {
      name: 'Manually Enter Author Info',
    })
    await userEvent.click(manualButton)

    await userEvent.type(
      screen.getByPlaceholderText('Full name of the author to add'),
      'New Author'
    )
    await userEvent.type(
      screen.getByPlaceholderText('Email of the author to add'),
      'New@Author.com'
    )
    await userEvent.click(screen.getByRole('button', { name: 'Add' }))

    await waitFor(() => {
      expect(onChange).toHaveBeenLastCalledWith(
        expect.objectContaining({
          fieldName: 'authors',
          value: expect.arrayContaining([
            { username: 'new@author.com', fullname: 'New Author', institutions: [] },
          ]),
        })
      )
    })
  })

  test('do not show custom author form when email author is not allowed', async () => {
    api.post = jest.fn(() =>
      Promise.resolve({
        profiles: [
          {
            id: '~test_id1',
            content: {
              names: [{ fullname: 'Test First Test Last', username: '~test_id1' }],
              preferredEmail: 'test@email.com',
              history: [],
            },
          },
        ],
      })
    )
    api.get = jest.fn(() => Promise.resolve({ count: 0, profiles: [] }))
    const onChange = jest.fn()
    const providerProps = {
      value: {
        field: {
          authors: {
            order: 2,
            value: {
              param: {
                type: 'author{}',
                properties: {
                  fullname: {
                    param: {
                      type: 'string',
                    },
                  },
                  username: {
                    param: {
                      type: 'string',
                      regex: '|',
                    },
                  },
                  institutions: {
                    param: {
                      type: 'object{}',
                      optional: false,
                      properties: {
                        name: {
                          param: {
                            type: 'string',
                          },
                        },
                        domain: {
                          param: {
                            type: 'string',
                          },
                        },
                        country: {
                          param: {
                            type: 'string',
                          },
                        },
                      },
                    },
                  },
                },
              },
            },
            description: 'Authors of paper.',
          },
        },
        onChange,
      },
    }

    renderWithEditorComponentContext(<ProfileSearchWithInstitutionWidget />, providerProps)

    await waitFor(() => expect(screen.getByText('Test First Test Last')).toBeInTheDocument())

    await userEvent.type(
      screen.getByPlaceholderText('search profiles by name or OpenReview profile ID'),
      'Nonexistent Author'
    )
    await userEvent.click(screen.getByText('Search'))

    expect(
      await screen.findByText('No results found for your search query.')
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Manually Enter Author Info' })
    ).not.toBeInTheDocument()
  })

  test('show email author as text without a profile link', async () => {
    api.post = jest.fn(() => Promise.resolve({ profiles: [] }))
    const onChange = jest.fn()
    const providerProps = {
      value: {
        field: {
          authors: {
            value: {
              param: {
                type: 'author{}',
                properties: {
                  fullname: { param: { type: 'string' } },
                  username: {
                    param: {
                      type: 'string',
                      regex: '^~\\S+$|^.+@.+$',
                    },
                  },

                  institutions: {
                    param: {
                      type: 'object{}',
                      optional: true,
                      properties: {
                        name: { param: { type: 'string' } },
                        domain: { param: { type: 'string' } },
                        country: { param: { type: 'string' } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        value: [{ username: 'email@author.com', fullname: 'Email Author', institutions: [] }],
        onChange,
      },
    }

    renderWithEditorComponentContext(<ProfileSearchWithInstitutionWidget />, providerProps)

    await waitFor(() => expect(screen.getByText('Email Author')).toBeInTheDocument())

    // rendered as a span, not a /profile link
    expect(screen.getByText('Email Author')).not.toHaveAttribute('href')
    // email is kept as the tooltip
    expect(screen.getByText('Email Author')).toHaveAttribute(
      'data-original-title',
      'email@author.com'
    )
    // no institution to choose for an email-only author
    expect(screen.getByRole('button', { name: 'No Institution' })).toBeDisabled()
  })

  test('load existing authors with a mix of tilde id and email', async () => {
    global.promptError = jest.fn()
    const apiPost = jest.fn(() =>
      Promise.resolve({
        profiles: [
          {
            id: '~test_id1',
            content: {
              names: [{ fullname: 'Test First Test Last', username: '~test_id1' }],
              preferredEmail: 'test@email.com',
              history: [],
            },
          },
        ],
      })
    )
    api.post = apiPost
    const onChange = jest.fn()
    const providerProps = {
      value: {
        field: {
          authors: {
            value: {
              param: {
                type: 'author{}',
                properties: {
                  fullname: { param: { type: 'string' } },
                  username: {
                    param: {
                      type: 'string',
                      regex: '^~\\S+$|^.+@.+$',
                    },
                  },

                  institutions: {
                    param: {
                      type: 'object{}',
                      optional: true,
                      properties: {
                        name: { param: { type: 'string' } },
                        domain: { param: { type: 'string' } },
                        country: { param: { type: 'string' } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        value: [
          { username: '~test_id1', fullname: 'Test First Test Last', institutions: [] },
          { username: 'email@author.com', fullname: 'Email Author', institutions: [] },
        ],
        onChange,
      },
    }

    renderWithEditorComponentContext(<ProfileSearchWithInstitutionWidget />, providerProps)

    await waitFor(() => {
      expect(screen.getByText('Test First Test Last')).toBeInTheDocument()
      expect(screen.getByText('Email Author')).toBeInTheDocument()
    })

    // tilde author keeps the profile link, email author is plain text
    expect(screen.getByText('Test First Test Last')).toHaveAttribute(
      'href',
      '/profile?id=~test_id1'
    )
    expect(screen.getByText('Email Author')).not.toHaveAttribute('href')

    // only the tilde id is sent to /profiles/search; the email is filtered out
    expect(apiPost).toHaveBeenCalledWith(
      '/profiles/search',
      { ids: ['~test_id1'] },
      expect.anything()
    )
    expect(global.promptError).not.toHaveBeenCalled()
  })

  test('disable add button for a duplicate email author', async () => {
    // it's possible to duplicate by mixing tildeId and email though because can't get profile by email
    api.post = jest.fn(() => Promise.resolve({ profiles: [] }))
    api.get = jest.fn(() => Promise.resolve({ count: 0, profiles: [] }))
    const onChange = jest.fn()
    const providerProps = {
      value: {
        field: {
          authors: {
            value: {
              param: {
                type: 'author{}',
                properties: {
                  fullname: { param: { type: 'string' } },
                  username: {
                    param: {
                      type: 'string',
                      regex: '^~\\S+$|^.+@.+$',
                    },
                  },

                  institutions: {
                    param: {
                      type: 'object{}',
                      optional: true,
                      properties: {
                        name: { param: { type: 'string' } },
                        domain: { param: { type: 'string' } },
                        country: { param: { type: 'string' } },
                      },
                    },
                  },
                },
              },
            },
          },
        },
        value: [{ username: 'email@author.com', fullname: 'Email Author', institutions: [] }],
        onChange,
      },
    }

    renderWithEditorComponentContext(<ProfileSearchWithInstitutionWidget />, providerProps)

    await waitFor(() => expect(screen.getByText('Email Author')).toBeInTheDocument())

    await userEvent.type(
      screen.getByPlaceholderText('search profiles by name or OpenReview profile ID'),
      'Nonexistent Author'
    )
    await userEvent.click(screen.getByText('Search'))

    const manualButton = await screen.findByRole('button', {
      name: 'Manually Enter Author Info',
    })
    await userEvent.click(manualButton)

    await userEvent.type(
      screen.getByPlaceholderText('Full name of the author to add'),
      'Email Author'
    )
    await userEvent.type(
      screen.getByPlaceholderText('Email of the author to add'),
      'Email@Author.com'
    )

    expect(screen.getByRole('button', { name: 'Add' })).toBeDisabled()
  })
})
