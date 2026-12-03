const JSDOMEnvironment = require('jest-environment-jsdom')

module.exports = class extends JSDOMEnvironment {
  constructor(...args) {
    super(...args)
    this.global.structuredClone = structuredClone
  }
}
