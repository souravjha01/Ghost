export class GhostError extends Error {
  constructor(
    message: string,
    public readonly code: string
  ) {
    super(message);
    this.name = 'GhostError';
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class ScannerError extends GhostError {
  constructor(
    message: string,
    public readonly path?: string
  ) {
    super(message, 'SCANNER_ERROR');
    this.name = 'ScannerError';
  }
}

export class ParserError extends GhostError {
  constructor(
    message: string,
    public readonly file?: string
  ) {
    super(message, 'PARSER_ERROR');
    this.name = 'ParserError';
  }
}

export class ResolverError extends GhostError {
  constructor(
    message: string,
    public readonly specifier?: string
  ) {
    super(message, 'RESOLVER_ERROR');
    this.name = 'ResolverError';
  }
}
