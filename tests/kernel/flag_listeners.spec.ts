/*
 * @adonisjs/ace
 *
 * (c) AdonisJS
 *
 * For the full copyright and license information, please view the LICENSE
 * file that was distributed with this source code.
 */

import { test } from '@japa/runner'
import { cliui } from '@poppinss/cliui'
import { type Prompt } from '@poppinss/prompts'
import { Kernel } from '../../src/kernel.ts'
import { BaseCommand } from '../../src/commands/base.ts'
import { ListLoader } from '../../src/loaders/list_loader.ts'
import { type ParsedOutput, type UIPrimitives } from '../../src/types.ts'

test.group('Kernel | handle', (group) => {
  group.each.teardown(() => {
    process.exitCode = undefined
  })

  test('execute flag listener on a global flag', async ({ assert }) => {
    const kernel = Kernel.create()

    class MakeController extends BaseCommand {
      static commandName = 'make:controller'
      async run() {
        return 'executed'
      }
    }
    MakeController.defineArgument('name', { type: 'string' })

    kernel.addLoader(new ListLoader([MakeController]))
    kernel.defineFlag('verbose', { type: 'boolean' })
    kernel.on('verbose', (Command, _, options) => {
      assert.strictEqual(Command, MakeController)
      assert.isTrue(options.flags.verbose)
    })

    await kernel.handle(['make:controller', 'users', '--verbose'])

    assert.equal(kernel.getState(), 'completed')
    assert.equal(kernel.exitCode, 0)
  })

  test('execute flag listener on a command flag', async ({ assert }) => {
    const kernel = Kernel.create()

    class MakeController extends BaseCommand {
      static commandName = 'make:controller'
      async run() {
        return 'executed'
      }
    }
    MakeController.defineArgument('name', { type: 'string' })
    MakeController.defineFlag('connection', { type: 'string' })

    kernel.addLoader(new ListLoader([MakeController]))
    kernel.defineFlag('verbose', { type: 'boolean' })
    kernel.on('connection', (Command, _, options) => {
      assert.strictEqual(Command, MakeController)
      assert.equal(options.flags.connection, 'sqlite')
    })

    await kernel.handle(['make:controller', 'users', '--connection', 'sqlite'])

    assert.equal(kernel.getState(), 'completed')
    assert.equal(kernel.exitCode, 0)
  })

  test('terminate from the flag listener', async ({ assert }) => {
    const kernel = Kernel.create()
    const stack: string[] = []

    class MakeController extends BaseCommand {
      static commandName = 'make:controller'
      constructor(
        $kernel: Kernel<typeof BaseCommand>,
        parsed: ParsedOutput,
        ui: UIPrimitives,
        prompt: Prompt
      ) {
        super($kernel, parsed, ui, prompt)
        stack.push('constructor')
      }

      async run() {
        stack.push('run')
        return 'executed'
      }
    }

    MakeController.defineArgument('name', { type: 'string' })
    kernel.addLoader(new ListLoader([MakeController]))

    kernel.defineFlag('help', { type: 'boolean' })
    kernel.on('help', () => {
      return true
    })

    await kernel.handle(['make:controller', 'users', '--help'])
    assert.equal(kernel.getState(), 'completed')
    assert.equal(kernel.exitCode, 0)
    assert.deepEqual(stack, [])
  })

  test('execute flag listener for the default command', async ({ assert }) => {
    class Help extends BaseCommand {
      static commandName = 'help'
      async run() {
        stack.push('run help')
      }
    }

    const kernel = new Kernel(Help, Kernel.commandExecutor)
    const stack: string[] = []

    kernel.defineFlag('help', { type: 'boolean' })
    kernel.on('help', (Command, _, options) => {
      assert.strictEqual(Command, Help)
      assert.isTrue(options.flags.help)
    })

    await kernel.handle(['--help'])

    assert.equal(kernel.getState(), 'completed')
    assert.equal(kernel.exitCode, 0)
    assert.deepEqual(stack, ['run help'])
  })

  test('terminate from the flag listener for the default command', async ({ assert }) => {
    const stack: string[] = []

    class Help extends BaseCommand {
      static commandName = 'help'
      async run() {
        stack.push('run help')
      }
    }

    const kernel = new Kernel(Help, Kernel.commandExecutor)
    kernel.defineFlag('help', { type: 'boolean' })

    kernel.on('help', (Command, _, options) => {
      assert.strictEqual(Command, Help)
      assert.isTrue(options.flags.help)
      return true
    })

    await kernel.handle(['--help'])

    assert.equal(kernel.getState(), 'completed')
    assert.equal(kernel.exitCode, 0)
    assert.deepEqual(stack, [])
  })
})

test.group('Kernel | flag listeners | shortcircuit', (group) => {
  group.each.teardown(() => {
    process.exitCode = undefined
  })

  test('skip command validation when a required flag is missing', async ({ assert }) => {
    const kernel = Kernel.create()
    kernel.ui = cliui({ mode: 'raw' })
    const stack: string[] = []

    class Deploy extends BaseCommand {
      static commandName = 'deploy'
      async run() {
        stack.push('run')
      }
    }
    Deploy.defineFlag('target', { type: 'string', required: true })

    kernel.addLoader(new ListLoader([Deploy]))
    kernel.defineFlag('help', { type: 'boolean' })
    kernel.on('help', ($Command, $kernel) => {
      stack.push(`help ${$Command.commandName}`)
      return $kernel.shortcircuit()
    })

    await kernel.handle(['deploy', '--help'])

    assert.equal(kernel.getState(), 'completed')
    assert.equal(kernel.exitCode, 0)
    assert.isUndefined(kernel.getMainCommand())
    assert.deepEqual(stack, ['help deploy'])
    assert.deepEqual(kernel.ui.logger.getRenderer().getLogs(), [])
  })

  test('skip command validation when a required argument is missing', async ({ assert }) => {
    const kernel = Kernel.create()
    kernel.ui = cliui({ mode: 'raw' })
    const stack: string[] = []

    class Deploy extends BaseCommand {
      static commandName = 'deploy'
      async run() {
        stack.push('run')
      }
    }
    Deploy.defineArgument('target', { type: 'string' })

    kernel.addLoader(new ListLoader([Deploy]))
    kernel.defineFlag('help', { type: 'boolean' })
    kernel.on('help', ($Command, $kernel) => {
      stack.push(`help ${$Command.commandName}`)
      return $kernel.shortcircuit()
    })

    await kernel.handle(['deploy', '--help'])

    assert.equal(kernel.getState(), 'completed')
    assert.equal(kernel.exitCode, 0)
    assert.isUndefined(kernel.getMainCommand())
    assert.deepEqual(stack, ['help deploy'])
    assert.deepEqual(kernel.ui.logger.getRenderer().getLogs(), [])
  })

  test('skip command validation when the listener prepends the command name to args', async ({
    assert,
  }) => {
    const kernel = Kernel.create()
    kernel.ui = cliui({ mode: 'raw' })
    const stack: string[] = []

    class Deploy extends BaseCommand {
      static commandName = 'deploy'
      async run() {
        stack.push('run')
      }
    }
    Deploy.defineArgument('target', { type: 'string' })
    Deploy.defineArgument('region', { type: 'string' })

    kernel.addLoader(new ListLoader([Deploy]))
    kernel.defineFlag('help', { type: 'boolean' })
    kernel.on('help', ($Command, $kernel, parsed) => {
      parsed.args.unshift($Command.commandName)
      stack.push(`help ${parsed.args[0]}`)
      return $kernel.shortcircuit()
    })

    await kernel.handle(['deploy', '--help'])

    assert.equal(kernel.getState(), 'completed')
    assert.equal(kernel.exitCode, 0)
    assert.isUndefined(kernel.getMainCommand())
    assert.deepEqual(stack, ['help deploy'])
    assert.deepEqual(kernel.ui.logger.getRenderer().getLogs(), [])
  })

  test('preserve the exit code set by the listener', async ({ assert }) => {
    const kernel = Kernel.create()
    kernel.ui = cliui({ mode: 'raw' })
    const stack: string[] = []

    class Deploy extends BaseCommand {
      static commandName = 'deploy'
      async run() {
        stack.push('run')
      }
    }
    Deploy.defineFlag('target', { type: 'string', required: true })

    kernel.addLoader(new ListLoader([Deploy]))
    kernel.defineFlag('help', { type: 'boolean' })
    kernel.on('help', (_, $kernel) => {
      $kernel.exitCode = 2
      return $kernel.shortcircuit()
    })

    await kernel.handle(['deploy', '--help'])

    assert.equal(kernel.getState(), 'completed')
    assert.equal(kernel.exitCode, 2)
    assert.deepEqual(stack, [])
    assert.deepEqual(kernel.ui.logger.getRenderer().getLogs(), [])
  })

  test('validate the command when the listener does not shortcircuit', async ({ assert }) => {
    const kernel = Kernel.create()
    kernel.ui = cliui({ mode: 'raw' })
    const stack: string[] = []

    class Deploy extends BaseCommand {
      static commandName = 'deploy'
      async run() {
        stack.push('run')
      }
    }
    Deploy.defineArgument('target', { type: 'string' })
    Deploy.defineFlag('region', { type: 'string', required: true })

    kernel.addLoader(new ListLoader([Deploy]))
    kernel.defineFlag('verbose', { type: 'boolean' })
    kernel.on('verbose', () => {
      stack.push('verbose')
    })

    await kernel.handle(['deploy', '--verbose'])

    assert.equal(kernel.getState(), 'completed')
    assert.equal(kernel.exitCode, 1)
    assert.deepEqual(stack, ['verbose'])
    assert.deepEqual(kernel.ui.logger.getRenderer().getLogs(), [
      {
        message: 'bgRed(white(  ERROR  )) Missing required argument "target"',
        stream: 'stderr',
      },
    ])
  })

  test('validate the command when a flag has no listener', async ({ assert }) => {
    const kernel = Kernel.create()
    kernel.ui = cliui({ mode: 'raw' })
    const stack: string[] = []

    class Deploy extends BaseCommand {
      static commandName = 'deploy'
      async run() {
        stack.push('run')
      }
    }
    Deploy.defineFlag('target', { type: 'string', required: true })

    kernel.addLoader(new ListLoader([Deploy]))
    kernel.defineFlag('help', { type: 'boolean' })

    await kernel.handle(['deploy', '--help'])

    assert.equal(kernel.getState(), 'completed')
    assert.equal(kernel.exitCode, 1)
    assert.deepEqual(stack, [])
    assert.deepEqual(kernel.ui.logger.getRenderer().getLogs(), [
      {
        message: 'bgRed(white(  ERROR  )) Missing required option "target"',
        stream: 'stderr',
      },
    ])
  })
})
