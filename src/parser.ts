/*
 * @adonisjs/ace
 *
 * (c) AdonisJS
 *
 * For the full copyright and license information, please view the LICENSE
 * file that was distributed with this source code.
 */

import yargsParser from 'yargs-parser'
import { yarsConfig } from './yars_config.ts'

import type {
  YargsOutput,
  ParsedOutput,
  FlagsParserOptions,
  ArgumentsParserOptions,
} from './types.ts'

/**
 * Parses the command line arguments. The flags are parsed using yargs-parser
 *
 * @example
 * ```ts
 * const parser = new Parser({ flagsParserOptions, argumentsParserOptions })
 * const parsed = parser.parse(['--verbose', 'create', 'User'])
 * console.log(parsed.args) // ['User']
 * console.log(parsed.flags) // { verbose: true }
 * ```
 */
export class Parser {
  /**
   * Parser options for flags and arguments
   */
  #options: {
    flagsParserOptions: FlagsParserOptions
    argumentsParserOptions: ArgumentsParserOptions[]
  }

  /**
   * Create a new parser instance
   *
   * @param options - Parser configuration options
   */
  constructor(options: {
    flagsParserOptions: FlagsParserOptions
    argumentsParserOptions: ArgumentsParserOptions[]
  }) {
    this.#options = options
  }

  /**
   * Parse flags using yargs parser
   *
   * @param argv - Command line arguments
   */
  #parseFlags(argv: string | string[]) {
    const {
      string = [],
      array = [],
      number = [],
      coerce = {},
      alias = {},
    } = this.#options.flagsParserOptions

    /**
     * yargs collects a repeated flag into an array. String and number
     * flags hold a single value, so the last one wins, like most CLIs.
     * This runs before the flag's own "parse" method. The wrapper is set
     * on every alias, so yargs uses it whichever spelling it looks up.
     */
    const scalarCoerce: Record<string, (value: any) => any> = { ...coerce }
    for (const flagName of ([] as string[]).concat(string, number)) {
      if (array.includes(flagName)) {
        continue
      }

      const names = [flagName].concat(alias[flagName] ?? [])
      const parse = names.map((name) => coerce[name]).find(Boolean)
      const wrapper = (value: any) => {
        const lastValue = Array.isArray(value) ? value[value.length - 1] : value
        return parse ? parse(lastValue) : lastValue
      }
      for (const name of names) {
        scalarCoerce[name] = wrapper
      }
    }

    const { argv: parsed, error } = yargsParser.detailed(argv, {
      ...this.#options.flagsParserOptions,
      /**
       * Array flags hold strings. Listing them as strings as well stops
       * yargs from turning values like "1e3" or "0x10" into numbers
       */
      string: ([] as string[]).concat(string, array),
      coerce: scalarCoerce,
      configuration: yarsConfig,
    })

    /**
     * yargs catches the errors raised by the coerce functions (the flag's
     * "parse" method) and only reports them in the detailed output.
     * Re-throw them, just like the errors raised by the "parse" method
     * of arguments.
     */
    if (error) {
      throw error
    }

    return parsed
  }

  /**
   * Scans for unknown flags in yargs output
   *
   * @param parsed - Parsed flags object
   */
  #scanUnknownFlags(parsed: { [key: string]: any }): string[] {
    const unknownFlags: string[] = []

    for (let key of Object.keys(parsed)) {
      if (!this.#options.flagsParserOptions.all.includes(key)) {
        unknownFlags.push(key)
      }
    }

    return unknownFlags
  }

  /**
   * Parse arguments by mimicking the yargs behavior
   *
   * @param parsedOutput - Output from yargs parser
   */
  #parseArguments(parsedOutput: YargsOutput): ParsedOutput {
    let lastParsedIndex = -1

    const output = this.#options.argumentsParserOptions.map((option, index) => {
      if (option.type === 'spread') {
        let value: any[] | undefined = parsedOutput._.slice(index)
        lastParsedIndex = parsedOutput._.length

        /**
         * Step 1
         *
         * Use default value when original value is not defined.
         */
        if (!value.length) {
          value = Array.isArray(option.default)
            ? option.default
            : option.default === undefined
              ? undefined
              : [option.default]
        }

        /**
         * Step 2
         *
         * Call parse method when value is not undefined
         */
        if (value !== undefined && option.parse) {
          value = option.parse(value)
        }

        return value
      }

      let value = parsedOutput._[index]
      lastParsedIndex = index + 1

      /**
       * Step 1:
       *
       * Use default value when original value is undefined
       * Original value set to empty string will be used
       * as real value. The behavior is same as yargs
       * flags parser `--connection=`
       */
      if (value === undefined) {
        value = option.default
      }

      /**
       * Step 2
       *
       * Call parse method when value is not undefined
       */
      if (value !== undefined && option.parse) {
        value = option.parse(value)
      }

      return value
    })

    const { '_': args, '--': o, ...rest } = parsedOutput

    return {
      args: output,
      nodeArgs: [],
      _: args.slice(lastParsedIndex === -1 ? 0 : lastParsedIndex),
      unknownFlags: this.#scanUnknownFlags(rest),
      flags: rest,
    }
  }

  /**
   * Parse command-line arguments into structured format
   *
   * @param argv - Command line arguments as string or array
   *
   * @example
   * ```ts
   * const parsed = parser.parse(['--verbose', 'create', 'User'])
   * // Returns: { args: ['User'], flags: { verbose: true }, ... }
   * ```
   */
  parse(argv: string | string[]) {
    return this.#parseArguments(this.#parseFlags(argv))
  }
}
