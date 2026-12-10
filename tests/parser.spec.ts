/*
 * @adonisjs/ace
 *
 * (c) AdonisJS
 *
 * For the full copyright and license information, please view the LICENSE
 * file that was distributed with this source code.
 */

import { test } from '@japa/runner'
import { Parser } from '../src/parser.ts'
import { BaseCommand } from '../src/commands/base.ts'

test.group('Parser | flags', () => {
  test('parse flags for all datatypes', ({ assert }) => {
    class MakeModel extends BaseCommand {}
    MakeModel.defineFlag('connection', { type: 'string' })
    MakeModel.defineFlag('dropAll', { type: 'boolean' })
    MakeModel.defineFlag('batchSize', { type: 'number' })
    MakeModel.defineFlag('files', { type: 'array' })

    assert.deepEqual(
      new Parser(MakeModel.getParserOptions()).parse(
        '--connection=sqlite --drop-all --batch-size=1 --files=a,b'
      ),
      {
        _: [],
        nodeArgs: [],
        args: [],
        unknownFlags: [],
        flags: {
          'batch-size': 1,
          'connection': 'sqlite',
          'drop-all': true,
          'files': ['a,b'],
        },
      }
    )

    assert.deepEqual(new Parser(MakeModel.getParserOptions()).parse('--files=a --files=b'), {
      _: [],
      nodeArgs: [],
      args: [],
      unknownFlags: [],
      flags: {
        files: ['a', 'b'],
      },
    })
  })

  test('keep numeric looking array flag values as strings', ({ assert }) => {
    class MakeModel extends BaseCommand {}
    MakeModel.defineFlag('tags', { type: 'array' })
    MakeModel.defineFlag('name', { type: 'string' })

    assert.deepEqual(
      new Parser(MakeModel.getParserOptions()).parse([
        '--tags',
        '1',
        '--tags',
        '02',
        '--tags',
        '1e3',
        '--tags',
        '0x10',
        '--tags',
        'v1.0',
        '--name',
        '1e3',
      ]),
      {
        _: [],
        nodeArgs: [],
        args: [],
        unknownFlags: [],
        flags: {
          tags: ['1', '02', '1e3', '0x10', 'v1.0'],
          name: '1e3',
        },
      }
    )
  })

  test('use the last value when a string or number flag is repeated', ({ assert }) => {
    class MakeModel extends BaseCommand {}
    MakeModel.defineFlag('name', { type: 'string' })
    MakeModel.defineFlag('batchSize', { type: 'number' })
    MakeModel.defineFlag('connection', {
      type: 'string',
      parse(value) {
        return `parsed:${value}`
      },
    })
    MakeModel.defineFlag('tags', { type: 'array' })

    assert.deepEqual(
      new Parser(MakeModel.getParserOptions()).parse([
        '--name=a',
        '--name=b',
        '--batch-size=1',
        '--batch-size=2',
        '--connection=pg',
        '--connection=sqlite',
        '--tags=a',
        '--tags=b',
      ]),
      {
        _: [],
        nodeArgs: [],
        args: [],
        unknownFlags: [],
        flags: {
          'name': 'b',
          'batch-size': 2,
          'connection': 'parsed:sqlite',
          'tags': ['a', 'b'],
        },
      }
    )
  })

  test('keep alias coercers and array flags when collapsing repeated values', ({ assert }) => {
    const parser = new Parser({
      flagsParserOptions: {
        all: ['name', 'tags'],
        string: ['name', 'tags'],
        array: ['tags'],
        alias: { name: 'n' },
        coerce: { n: (value: string) => value.toUpperCase() },
      },
      argumentsParserOptions: [],
    })

    assert.deepEqual(parser.parse(['-n', 'alice', '-n', 'bob', '--tags=a', '--tags=b']).flags, {
      name: 'BOB',
      tags: ['a', 'b'],
    })
  })

  test('parse flags using aliases', ({ assert }) => {
    class MakeModel extends BaseCommand {}
    MakeModel.defineFlag('connection', { type: 'string', alias: 'c' })
    MakeModel.defineFlag('dropAll', { type: 'boolean', alias: 'd' })
    MakeModel.defineFlag('batchSize', { type: 'number', alias: 'b' })
    MakeModel.defineFlag('files', { type: 'array', alias: 'f' })

    assert.deepEqual(new Parser(MakeModel.getParserOptions()).parse('-c=sqlite -d -b=1 -f=a,b'), {
      _: [],
      nodeArgs: [],
      args: [],
      unknownFlags: [],
      flags: {
        'batch-size': 1,
        'connection': 'sqlite',
        'drop-all': true,
        'files': ['a,b'],
      },
    })

    assert.deepEqual(new Parser(MakeModel.getParserOptions()).parse('-f=a -f=b'), {
      _: [],
      nodeArgs: [],
      args: [],
      unknownFlags: [],
      flags: {
        files: ['a', 'b'],
      },
    })
  })

  test('do not set flag when not mentioned', ({ assert }) => {
    class MakeModel extends BaseCommand {}
    MakeModel.defineFlag('dropAll', { type: 'boolean' })
    MakeModel.defineFlag('connection', { type: 'string' })
    MakeModel.defineFlag('batchSize', { type: 'number' })
    MakeModel.defineFlag('files', { type: 'array' })

    const output = new Parser(MakeModel.getParserOptions()).parse('')
    assert.deepEqual(output, {
      _: [],
      nodeArgs: [],
      args: [],
      unknownFlags: [],
      flags: {},
    })
  })

  test('set flags to default values when not mentioned', ({ assert }) => {
    class MakeModel extends BaseCommand {}
    MakeModel.defineFlag('dropAll', { type: 'boolean', default: false })
    MakeModel.defineFlag('connection', { type: 'string', default: 'sqlite' })
    MakeModel.defineFlag('batchSize', { type: 'number', default: 1 })
    MakeModel.defineFlag('files', { type: 'array' })

    const output = new Parser(MakeModel.getParserOptions()).parse('')
    assert.deepEqual(output, {
      _: [],
      nodeArgs: [],
      args: [],
      unknownFlags: [],
      flags: {
        'batch-size': 1,
        'drop-all': false,
        'connection': 'sqlite',
      },
    })
  })

  test('set flags to default values when mentioned with no value', ({ assert }) => {
    class MakeModel extends BaseCommand {}
    MakeModel.defineFlag('dropAll', { type: 'boolean', default: false })
    MakeModel.defineFlag('connection', { type: 'string', default: 'sqlite' })
    MakeModel.defineFlag('batchSize', { type: 'number', default: 1 })
    MakeModel.defineFlag('files', { type: 'array', default: ['a.txt'] })

    const output = new Parser(MakeModel.getParserOptions()).parse(
      '--connection --batch-size --files'
    )

    assert.deepEqual(output, {
      _: [],
      nodeArgs: [],
      args: [],
      unknownFlags: [],
      flags: {
        'batch-size': 1,
        'drop-all': false,
        'connection': 'sqlite',
        'files': ['a.txt'],
      },
    })
  })

  test('parse flags using the parse method', ({ assert }) => {
    class MakeModel extends BaseCommand {}
    MakeModel.defineFlag('dropAll', {
      type: 'boolean',
      default: false,
      parse(value) {
        return value ? 1 : 0
      },
    })
    MakeModel.defineFlag('connection', {
      type: 'string',
      default: 'DEFAULT_CONN',
      parse(value) {
        return value === 'DEFAULT_CONN' ? 'sqlite' : value
      },
    })
    MakeModel.defineFlag('batchSize', {
      type: 'number',
      default: 1,
      parse(value) {
        return Number.isNaN(value) ? 1 : value
      },
    })
    MakeModel.defineFlag('files', {
      type: 'array',
      default: [],
      parse(value) {
        return value
      },
    })

    const output = new Parser(MakeModel.getParserOptions()).parse(
      '--batch-size=1 --connection=mysql --drop-all --files'
    )

    assert.deepEqual(output, {
      _: [],
      nodeArgs: [],
      args: [],
      unknownFlags: [],
      flags: {
        'batch-size': 1,
        'drop-all': 1,
        'connection': 'mysql',
        'files': [],
      },
    })
  })

  test('call parse method for default values', ({ assert }) => {
    class MakeModel extends BaseCommand {}
    MakeModel.defineFlag('dropAll', {
      type: 'boolean',
      default: false,
      parse(value) {
        return value ? 1 : 0
      },
    })
    MakeModel.defineFlag('connection', {
      type: 'string',
      default: 'DEFAULT_CONN',
      parse(value) {
        return value === 'DEFAULT_CONN' ? 'sqlite' : value
      },
    })
    MakeModel.defineFlag('batchSize', {
      type: 'number',
      default: 1,
      parse(value) {
        return Number.isNaN(value) ? 1 : value
      },
    })
    MakeModel.defineFlag('files', {
      type: 'array',
      default: [],
      parse(value) {
        return value
      },
    })

    const output = new Parser(MakeModel.getParserOptions()).parse('--batch-size')
    assert.deepEqual(output, {
      _: [],
      nodeArgs: [],
      args: [],
      unknownFlags: [],
      flags: {
        'batch-size': 1,
        'drop-all': 0,
        'connection': 'sqlite',
        'files': [],
      },
    })
  })

  test('do not call parse method when flags are not mentioned', ({ assert }) => {
    class MakeModel extends BaseCommand {}
    MakeModel.defineFlag('dropAll', {
      type: 'boolean',
      parse(value) {
        return value ? 1 : 0
      },
    })
    MakeModel.defineFlag('files', {
      type: 'array',
      parse(value) {
        return value
      },
    })

    const output = new Parser(MakeModel.getParserOptions()).parse('')
    assert.deepEqual(output, {
      _: [],
      nodeArgs: [],
      args: [],
      unknownFlags: [],
      flags: {},
    })
  })

  test('raise errors thrown by the parse method', ({ assert }) => {
    class Deploy extends BaseCommand {}
    Deploy.defineFlag('environment', {
      type: 'string',
      parse(value) {
        if (value !== 'production') {
          throw new Error(`Invalid environment "${value}"`)
        }
        return value
      },
    })
    Deploy.defineFlag('replicas', {
      type: 'number',
      parse(value) {
        if (value > 3) {
          throw new Error('Cannot run more than 3 replicas')
        }
        return value
      },
    })
    Deploy.defineFlag('regions', {
      type: 'array',
      parse(values) {
        if (values.includes('mars')) {
          throw new Error('Unknown region "mars"')
        }
        return values
      },
    })

    const parser = new Parser(Deploy.getParserOptions())
    assert.throws(() => parser.parse('--environment=staging'), 'Invalid environment "staging"')
    assert.throws(() => parser.parse('--replicas=5'), 'Cannot run more than 3 replicas')
    assert.throws(() => parser.parse('--regions=eu --regions=mars'), 'Unknown region "mars"')
    assert.deepEqual(parser.parse('--environment=production --replicas=2 --regions=eu').flags, {
      environment: 'production',
      replicas: 2,
      regions: ['eu'],
    })
  })

  test('detect unknown flags', ({ assert }) => {
    class MakeModel extends BaseCommand {}
    MakeModel.defineFlag('connection', { type: 'string' })

    const output = new Parser(MakeModel.getParserOptions()).parse(
      '--connection=sqlite --foo --bar=baz'
    )

    assert.deepEqual(output, {
      _: [],
      nodeArgs: [],
      args: [],
      unknownFlags: ['foo', 'bar'],
      flags: {
        foo: true,
        bar: 'baz',
        connection: 'sqlite',
      },
    })
  })

  test('parse big numbers', ({ assert }) => {
    class MakeModel extends BaseCommand {}
    MakeModel.defineFlag('connection', { type: 'string' })
    MakeModel.defineFlag('batchSize', { type: 'number' })

    assert.deepEqual(
      new Parser(MakeModel.getParserOptions()).parse(
        '--connection=111111111111111111111111 --batch-size=111111111111111111111111'
      ),
      {
        _: [],
        nodeArgs: [],
        args: [],
        unknownFlags: [],
        flags: {
          'batch-size': 1.1111111111111111e23, // converted to number
          'connection': '111111111111111111111111', // retains string value
        },
      }
    )
  })
})

test.group('Parser | arguments', () => {
  test('parse arguments for all datatypes', ({ assert }) => {
    class MakeModel extends BaseCommand {}
    MakeModel.defineArgument('name', { type: 'string' })
    MakeModel.defineArgument('connections', { type: 'spread' })

    const output = new Parser(MakeModel.getParserOptions()).parse('user sqlite mysql pg')
    assert.deepEqual(output, {
      _: [],
      nodeArgs: [],
      args: ['user', ['sqlite', 'mysql', 'pg']],
      unknownFlags: [],
      flags: {},
    })
  })

  test('use default value when argument is not mentioned', ({ assert }) => {
    class MakeModel extends BaseCommand {}
    MakeModel.defineArgument('name', { type: 'string' })
    MakeModel.defineArgument('connections', { type: 'spread', default: ['sqlite'] })

    const output = new Parser(MakeModel.getParserOptions()).parse('user')
    assert.deepEqual(output, {
      _: [],
      nodeArgs: [],
      args: ['user', ['sqlite']],
      unknownFlags: [],
      flags: {},
    })
  })

  test('do not use default value when argument is mentioned as empty string', ({ assert }) => {
    class MakeModel extends BaseCommand {}
    MakeModel.defineArgument('name', { type: 'string' })
    MakeModel.defineArgument('connections', { type: 'spread', default: ['sqlite'] })

    const output = new Parser(MakeModel.getParserOptions()).parse(['user', ''])
    assert.deepEqual(output, {
      _: [],
      nodeArgs: [],
      args: ['user', ['']],
      unknownFlags: [],
      flags: {},
    })
  })

  test('call parse method', ({ assert }) => {
    class MakeModel extends BaseCommand {}
    MakeModel.defineArgument('name', {
      type: 'string',
      parse(value) {
        return value.toUpperCase()
      },
    })
    MakeModel.defineArgument('connections', {
      type: 'spread',
      parse(values) {
        return values.map((value: string) => value.toUpperCase())
      },
    })

    const output = new Parser(MakeModel.getParserOptions()).parse(['user', 'sqlite', 'pg'])
    assert.deepEqual(output, {
      _: [],
      nodeArgs: [],
      args: ['USER', ['SQLITE', 'PG']],
      unknownFlags: [],
      flags: {},
    })
  })

  test('call parse method on default value', ({ assert }) => {
    class MakeModel extends BaseCommand {}
    MakeModel.defineArgument('name', {
      type: 'string',
      default: 'post',
      parse(value) {
        return value.toUpperCase()
      },
    })
    MakeModel.defineArgument('connections', {
      type: 'spread',
      default: ['sqlite'],
      parse(values) {
        return values.map((value: string) => value.toUpperCase())
      },
    })

    const output = new Parser(MakeModel.getParserOptions()).parse([])
    assert.deepEqual(output, {
      _: [],
      nodeArgs: [],
      args: ['POST', ['SQLITE']],
      unknownFlags: [],
      flags: {},
    })
  })

  test('do not call parse when value is undefined', ({ assert }) => {
    class MakeModel extends BaseCommand {}
    MakeModel.defineArgument('name', {
      type: 'string',
      parse(value) {
        return value.toUpperCase()
      },
    })
    MakeModel.defineArgument('connections', {
      type: 'spread',
      parse(values) {
        return values.map((value: string) => value.toUpperCase())
      },
    })

    const output = new Parser(MakeModel.getParserOptions()).parse([])
    assert.deepEqual(output, {
      _: [],
      nodeArgs: [],
      args: [undefined, undefined],
      unknownFlags: [],
      flags: {},
    })
  })

  test('cast spread default value to array', ({ assert }) => {
    class MakeModel extends BaseCommand {}
    MakeModel.defineArgument('name', {
      type: 'string',
    })
    MakeModel.defineArgument('connections', {
      type: 'spread',
      default: 1,
    })

    const output = new Parser(MakeModel.getParserOptions()).parse([])
    assert.deepEqual(output, {
      _: [],
      nodeArgs: [],
      args: [undefined, [1]],
      unknownFlags: [],
      flags: {},
    })
  })

  test('define different data type for string default value', ({ assert }) => {
    class MakeModel extends BaseCommand {}
    MakeModel.defineArgument('name', {
      type: 'string',
      default: null,
    })
    MakeModel.defineArgument('connections', {
      type: 'spread',
      default: 1,
    })

    const output = new Parser(MakeModel.getParserOptions()).parse([])
    assert.deepEqual(output, {
      _: [],
      nodeArgs: [],
      args: [null, [1]],
      unknownFlags: [],
      flags: {},
    })
  })
})
