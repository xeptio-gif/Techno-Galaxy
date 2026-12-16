
const fs = require('fs')
const path = require('path')
const https = require('https')
const crypto = require('crypto')

const MINECRAFT_VERSION = '1.20.1'
const FORGE_VERSION = '47.4.28'

const FORGE_FULL_VERSION = `${MINECRAFT_VERSION}-${FORGE_VERSION}`

const FORGE_INSTALLER_URL =
    `https://maven.minecraftforge.net/net/minecraftforge/forge/${FORGE_FULL_VERSION}/forge-${FORGE_FULL_VERSION}-installer.jar`

exports.downloadForgeInstaller = async function(directory) {

    fs.mkdirSync(directory, { recursive: true })

    const destination = path.join(
        directory,
        `forge-${FORGE_FULL_VERSION}-installer.jar`
    )

    return new Promise((resolve, reject) => {

        https.get(FORGE_INSTALLER_URL, response => {

            if (response.statusCode !== 200) {
                response.resume()
                reject(new Error(`Erreur HTTP ${response.statusCode}`))
                return
            }

            const file = fs.createWriteStream(destination)

            response.on('error', error => {
                file.destroy()
                reject(error)
            })

            file.on('error', reject)

            response.pipe(file)

            file.on('finish', () => {
                file.close(() => resolve(destination))
            })

        }).on('error', reject)

    })
}

const { spawn } = require('child_process')

exports.installForge = async function(javaExecutable, minecraftDirectory, installerDirectory) {

    const installer = await exports.downloadForgeInstaller(installerDirectory)
        const expectedHash = 'd615397a6b2f1e99d4b454e2db2b4ca2e94be91d5e0243c8c7e023d965db39e7'

    const actualHash = crypto
        .createHash('sha256')
        .update(fs.readFileSync(installer))
        .digest('hex')

    if (actualHash !== expectedHash) {
        fs.unlinkSync(installer)
        throw new Error('Integrite de Forge invalide')
    }

    console.log('[Forge] Integrite verifiee')

    fs.mkdirSync(minecraftDirectory, { recursive: true })

    const profilesPath = path.join(
        minecraftDirectory,
        'launcher_profiles.json'
    )

    if (!fs.existsSync(profilesPath)) {
        fs.writeFileSync(
            profilesPath,
            JSON.stringify({ profiles: {} })
        )
    }

    return new Promise((resolve, reject) => {

        const process = spawn(javaExecutable, [
            '-jar',
            path.resolve(installer),
            '--installClient',
            path.resolve(minecraftDirectory)
        ], {
            windowsHide: true
        })

        process.stdout.on('data', data => {
            console.log('[Forge]', data.toString())
        })

        process.stderr.on('data', data => {
            console.error('[Forge]', data.toString())
        })

        process.on('error', reject)

        process.on('close', code => {
            if (code === 0) {
                resolve()
            } else {
                reject(new Error(
                    `Installation Forge échouée : ${code}`
                ))
            }
        })
    })
}

exports.needsForgeInstallation = async function(server) {

    const forgeModule = server.modules.find(module =>
        module.rawModule.type === 'ForgeHosted' ||
        module.rawModule.type === 'Forge'
    )

    if (!forgeModule) {
        throw new Error('Module Forge introuvable')
    }

    async function checkModule(module) {

        const filePath = module.getPath()

      if (!fs.existsSync(filePath)) {
    console.error('[Forge] Fichier manquant :', filePath)
    return false
      }

        const actualHash = crypto
            .createHash('md5')
            .update(fs.readFileSync(filePath))
            .digest('hex')

        const expectedHash = module.rawModule.artifact.MD5

       if (actualHash.toLowerCase() !== expectedHash.toLowerCase()) {
    console.error('[Forge] Fichier invalide :', filePath)
    console.error('[Forge] MD5 attendu :', expectedHash)
    console.error('[Forge] MD5 obtenu :', actualHash)
    return false
       }

        for (const subModule of module.subModules) {
            if (!await checkModule(subModule)) {
                return false
            }
        }

        return true
    }

    return !await checkModule(forgeModule)
}
