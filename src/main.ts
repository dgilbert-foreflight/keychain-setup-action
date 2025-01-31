import * as core from '@actions/core'
import { createKeychain, importCertificate, listCertificates } from './keychain'
import { promises as fsPromises } from 'fs'
import { isMacOS } from '@actions/core/lib/platform'

/**
 * The main function for the action.
 * @returns {Promise<void>} Resolves when the action is complete.
 */
export async function setupKeychain(): Promise<void> {
  const keychainName: string =
    core.getInput('keychain-name', { required: true }) + '.keychain'
  const keychainPassword: string = core.getInput('keychain-password', {
    required: true
  })
  const keychainTimeout: number = parseInt(
    core.getInput('keychain-timeout') || '3600'
  )
  core.setSecret(keychainPassword)

  // Import the certificates
  const signingCertificates: string[] = core.getMultilineInput(
    'signing-certificates',
    { required: true }
  )
  const signingCertificatePassphrase: string = core.getInput(
    'signing-certificate-passphrase',
    { required: true }
  )
  core.setSecret(signingCertificatePassphrase)

  try {
    if (!isMacOS) {
      throw new Error(
        `${process.platform} not supported. This action is only supported on macOS`
      )
    }

    // Create the keychain
    await createKeychain(keychainName, keychainPassword, keychainTimeout)

    await core.group(
      `Importing ${signingCertificates.length} certificates`,
      async () => {
        for (let i = 0; i < signingCertificates.length; i++) {
          core.info(
            `Importing certificate ${i + 1} of ${signingCertificates.length}`
          )
          // Decode the certificate from base64
          const certificateData = Buffer.from(signingCertificates[i], 'base64')
          const certificatePath = `${process.env.RUNNER_TEMP}/Certificate_${i}.p12`

          // Write the certificate to a temporary file
          await fsPromises.writeFile(certificatePath, certificateData)
          // Import the certificate to the keychain
          await importCertificate(
            certificatePath,
            signingCertificatePassphrase,
            keychainName,
            keychainPassword
          )

          // Delete the temporary certificate file after importing
          if (!core.isDebug()) {
            await fsPromises.rm(certificatePath)
          }
        }
        core.info('\x1b[32mCertificates imported successfully\x1b[0m')
      }
    )

    // List the certificates in the keychain
    const certificates = await listCertificates(keychainName)
    core.info(
      `\x1b[33mCertificates in ${keychainName}: \n\x1b[0m` +
        certificates.map(cert => `\x1b[33m  * ${cert}\x1b[0m`).join('\n')
    )
  } catch (error) {
    // Fail the workflow run if an error occurs
    core.setFailed(`${(error as Error)?.message ?? error}`)
  }
}
