/*
 * @adonisjs/ace
 *
 * (c) AdonisJS
 *
 * For the full copyright and license information, please view the LICENSE
 * file that was distributed with this source code.
 */

import { test } from '@japa/runner'
import { Kernel } from '../../src/kernel.ts'
import { BaseCommand } from '../../src/commands/base.ts'
import { ListLoader } from '../../src/loaders/list_loader.ts'

test.group('Kernel | global flags', () => {
  test('define global flags', async ({ assert }) => {
    const kernel = Kernel.create()
    const kernel1 = Kernel.create()

    kernel.defineFlag('help', { type: 'boolean' })
    kernel1.defineFlag('version', { type: 'boolean' })

    assert.deepEqual(kernel.flags, [
      {
        flagName: 'help',
        name: 'help',
        type: 'boolean',
        required: false,
      },
    ])
    assert.deepEqual(kernel1.flags, [
      {
        flagName: 'version',
        name: 'version',
        type: 'boolean',
        required: false,
      },
    ])
  })

  test('prefer command aliases over conflicting global aliases', async ({ assert }) => {
    class Serve extends BaseCommand {
      static commandName = 'serve'
      declare host: string

      async run() {
        return this.host
      }
    }
    Serve.defineFlag('host', { type: 'string', alias: 'h' })

    const cases = [
      { argv: ['serve', '-h', 'example.test'], host: 'example.test' },
      { argv: ['serve', '--host', 'example.test'], host: 'example.test' },
      { argv: ['serve', '--help'], help: true },
      { argv: ['serve', '-h', 'example.test'], host: 'example.test', aliases: ['h', 'H'] },
      { argv: ['serve', '-H'], help: true, aliases: ['h', 'H'] },
      { argv: ['list', '-h'], help: true },
    ]

    for (const { argv, host, help = false, aliases = 'h' } of cases) {
      const kernel = Kernel.create()
      let isHelpRequested = false

      kernel.addLoader(new ListLoader([Serve]))
      kernel.defineFlag('help', { type: 'boolean', alias: aliases })
      kernel.on('help', (_, self, parsed) => {
        isHelpRequested = parsed.flags.help === true
        return self.shortcircuit()
      })

      await kernel.handle(argv)

      assert.equal(kernel.exitCode, 0, argv.join(' '))
      assert.equal(kernel.getMainCommand()?.result, host, argv.join(' '))
      assert.equal(isHelpRequested, help, argv.join(' '))
    }
  })

  test('disallow registering global flags after kernel is booted', async ({ assert }) => {
    const kernel = Kernel.create()
    await kernel.boot()

    assert.throws(
      () => kernel.defineFlag('help', { type: 'boolean' }),
      'Cannot register global flag in "booted" state'
    )
  })
})
