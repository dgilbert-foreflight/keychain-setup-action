import * as core from '@actions/core'
import { deleteKeychain } from './keychain'

export async function cleanup(): Promise<void> {
  try {
    // Cleanup the keychain
    const keychainName =
      core.getState('keychain-name') || process.env[`STATE_keychain-name`]
    if (!keychainName) {
      throw new Error('keychain-name not found')
    }
    await deleteKeychain(keychainName)
  } catch (error) {
    core.setFailed(`${(error as Error)?.message ?? error}`)
  }
}
