/**
 * The entrypoint for the action.
 */
import { setupKeychain } from './main'
import * as stateHelper from './state-helper'
import { cleanup } from './cleanup'
import * as core from '@actions/core'
export async function run(): Promise<void> {
  if (!stateHelper.isPost) {
    await setupKeychain()
  } else {
    if (!core.isDebug()) {
      await cleanup()
    }
  }
}
