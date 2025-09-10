import * as core from '@actions/core'
import * as exec from '@actions/exec'

/**
 * Create a keychain and set the default timeout
 * @returns {Promise<void>} Resolves when the keychain is created
 */
export async function createKeychain(
  keychainName: string,
  keychainPassword: string,
  keychainTimeout: number
): Promise<void> {
  return new Promise((resolve, reject) => {
    core.setSecret(keychainPassword)

    // Delete the keychain (if it already exists)
    deleteKeychain(keychainName)
      .catch(() => {
        core.debug(`Keychain ${keychainName} does not exist`)
      })
      .then(async () => {
        // Create the keychain
        core.debug(`Creating keychain ${keychainName}`)
        await exec.exec('security', [
          'create-keychain',
          '-p',
          keychainPassword,
          keychainName
        ])

        core.info(`Keychain ${keychainName} created`)

        // Unlock the keychain
        core.debug(`Unlocking keychain ${keychainName}`)
        await exec.exec('security', [
          'unlock-keychain',
          '-p',
          keychainPassword,
          keychainName
        ])

        // Set the keychain timeout
        core.debug(`Setting keychain timeout to ${keychainTimeout} seconds`)
        await exec.exec('security', [
          'set-keychain-settings',
          '-t',
          keychainTimeout.toString(),
          '-u',
          keychainName
        ])

        // Reveal the keychain to the user
        core.debug(`Revealing keychain ${keychainName} to the user`)
        await exec.exec('security', [
          'list-keychains',
          '-d',
          'user',
          '-s',
          'login.keychain',
          keychainName
        ])

        // Set outputs for other workflow steps to use
        core.setOutput('keychain-name', keychainName)
        // Save the keychain name for cleanup
        core.saveState('keychain-name', keychainName)
        resolve()
      })
      .catch(error => {
        reject(error instanceof Error ? error : new Error(String(error)))
      })
  })
}

/**
 * Deletes a keychain
 * @returns {Promise<void>} Resolves when the keychain is deleted
 */
export async function deleteKeychain(keychainName: string): Promise<void> {
  return new Promise((resolve, reject) => {
    core.debug(`Deleting keychain ${keychainName}`)
    exec
      .exec('security', ['delete-keychain', keychainName])
      .then(() => {
        core.info(`Keychain ${keychainName} deleted`)
        resolve()
      })
      .catch(error => {
        reject(error instanceof Error ? error : new Error(String(error)))
      })
  })
}

/**
 * Imports a certificate into the keychain
 * @returns {Promise<void>} Resolves when the certificate is imported
 */
export async function importCertificate(
  certificatePath: string,
  certificatePassphrase: string,
  keychainName: string,
  keychainPassword: string
): Promise<void> {
  return new Promise((resolve, reject) => {
    core.setSecret(certificatePassphrase)
    core.setSecret(keychainPassword)

    core.debug(`Importing ${certificatePath} into keychain ${keychainName}`)
    exec
      .exec('security', [
        'import',
        certificatePath,
        '-P',
        certificatePassphrase,
        '-k',
        keychainName,
        '-t',
        'cert',
        '-f',
        'pkcs12',
        '-T',
        '/usr/bin/codesign',
        '-T',
        '/usr/bin/productsign',
        '-T',
        '/usr/bin/productbuild',
        '-x'
      ])
      .then(async () => {
        // Give signing tools access to the signing key
        core.debug('Setting key-partition-list')
        return exec.exec('security', [
          'set-key-partition-list',
          '-S',
          'apple-tool:,apple:,codesign:',
          '-s',
          '-k',
          keychainPassword,
          keychainName
        ])
      })
      .then(() => {
        resolve()
      })
      .catch(error => {
        reject(error instanceof Error ? error : new Error(String(error)))
      })
  })
}

/**
 * Display Certificates in the keychain
 * @returns {Promise<string[]>} Resolves with an array of certificate names
 */
export async function listCertificates(
  keychainName: string
): Promise<string[]> {
  return exec
    .getExecOutput('security', ['find-certificate', '-a', keychainName])
    .then(({ stdout }) => {
      // Look for certificates with labels like "Apple Development" or "Apple Distribution"
      const lablRegex =
        /"labl"<blob>="([^"]*(?:Development|Distribution|Mac|iPhone)[^"]*)"/g
      let match: RegExpExecArray | null
      const certificateLabels = []

      while ((match = lablRegex.exec(stdout)) !== null) {
        certificateLabels.push(match[1])
      }
      return certificateLabels
    })
    .catch(error => {
      throw error instanceof Error ? error : new Error(String(error))
    })
}
