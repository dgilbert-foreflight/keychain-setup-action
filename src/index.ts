/**
 * The entrypoint for the action.
 */
import { setupKeychain } from './main'
import * as stateHelper from './state-helper'
import { cleanup } from './cleanup'

export async function run(): Promise<void> {
  if (!stateHelper.isPost) {
    await setupKeychain()
  } else {
    await cleanup()
  }
}
