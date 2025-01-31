import * as core from '@actions/core'

export const isPost = !!core.getState('isPost') || !!process.env[`STATE_isPost`]

export const createdKeychainName =
  core.getState('keychain-name') || process.env[`STATE_keychain-name`]

// Publish a variable so that when the POST action runs, it can determine it should run the cleanup logic.
// This is necessary since we don't have a separate entry point.
if (!isPost) {
  core.saveState('isPost', 'true')
}
