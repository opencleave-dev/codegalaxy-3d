import { describe, expect, it } from 'vitest'
import { parseGitHubUrl } from '../src/parser/githubLoader'

describe('parseGitHubUrl', () => {
  it('parses full GitHub URLs, branches, .git suffixes, and owner/repo shorthand', () => {
    expect(parseGitHubUrl('https://github.com/pmndrs/zustand')).toEqual({
      owner: 'pmndrs',
      repo: 'zustand',
      branch: undefined,
    })

    expect(parseGitHubUrl('https://github.com/facebook/react.git/')).toEqual({
      owner: 'facebook',
      repo: 'react',
      branch: undefined,
    })

    expect(parseGitHubUrl('https://github.com/vercel/next.js/tree/canary/packages')).toEqual({
      owner: 'vercel',
      repo: 'next.js',
      branch: 'canary/packages',
    })

    expect(parseGitHubUrl('immerjs/immer')).toEqual({
      owner: 'immerjs',
      repo: 'immer',
    })
  })

  it('rejects non-GitHub hosts and malformed inputs', () => {
    expect(parseGitHubUrl('')).toBeNull()
    expect(parseGitHubUrl('https://gitlab.com/org/repo')).toBeNull()
    expect(parseGitHubUrl('https://github.com/onlyowner')).toBeNull()
  })
})
