import {
  cpSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  writeFileSync,
} from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const appDirectory = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const workspaceDirectory = resolve(appDirectory, '..')
const publicDirectory = resolve(appDirectory, 'public')
const databaseSource = resolve(workspaceDirectory, 'MILB_PYQ_Database')
const calculatorSource = resolve(workspaceDirectory, 'gate calculator')

const packagedAssets = [
  resolve(publicDirectory, 'data', 'local_questions.json'),
  resolve(publicDirectory, 'data', 'assets'),
  resolve(publicDirectory, 'calculator', 'popup.html'),
  resolve(publicDirectory, 'calculator', 'calclayout.css'),
  resolve(publicDirectory, 'calculator', 'embed.css'),
  resolve(publicDirectory, 'calculator', 'oscZenoedited.js'),
  resolve(publicDirectory, 'calculator', 'jquery-1.8.0.min.js'),
  resolve(publicDirectory, 'calculator', 'jquery-ui.min.js'),
]

if (!existsSync(databaseSource) || !existsSync(calculatorSource)) {
  const missingAssets = packagedAssets.filter((path) => !existsSync(path))
  const packagedDataAssets = resolve(publicDirectory, 'data', 'assets')
  if (
    missingAssets.length > 0 ||
    readdirSync(packagedDataAssets).length === 0
  ) {
    throw new Error(
      `Source data folders are unavailable and packaged public assets are incomplete: ${missingAssets.join(', ')}`,
    )
  }
  console.log('Using packaged public data and calculator assets.')
} else {
  const databaseDestination = resolve(publicDirectory, 'data')
  mkdirSync(databaseDestination, { recursive: true })
  copyFileSync(
    resolve(databaseSource, 'local_questions.json'),
    resolve(databaseDestination, 'local_questions.json'),
  )
  cpSync(
    resolve(databaseSource, 'assets'),
    resolve(databaseDestination, 'assets'),
    { recursive: true, force: true },
  )

  const calculatorDestination = resolve(publicDirectory, 'calculator')
  mkdirSync(calculatorDestination, { recursive: true })

  for (const filename of [
    'popup.html',
    'calclayout.css',
    'oscZenoedited.js',
    'jquery-1.8.0.min.js',
  ]) {
    copyFileSync(
      resolve(calculatorSource, filename),
      resolve(calculatorDestination, filename),
    )
  }

  copyFileSync(
    resolve(calculatorSource, 'jquery-ui-1.11.3.min.js'),
    resolve(calculatorDestination, 'jquery-ui.min.js'),
  )

  const originalHtml = readFileSync(resolve(calculatorDestination, 'popup.html'), 'utf8')
  const embeddedHtml = originalHtml.replace(
    '</head>',
    '  <link type="text/css" rel="stylesheet" href="embed.css" />\n</head>',
  )
  if (embeddedHtml === originalHtml) {
    throw new Error('Could not add the calculator embedding stylesheet.')
  }
  writeFileSync(resolve(calculatorDestination, 'popup.html'), embeddedHtml)

  console.log('Prepared local question data and calculator assets.')
}
