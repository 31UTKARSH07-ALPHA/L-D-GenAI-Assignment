/** Raised when the AI provider fails or returns no usable text. Mapped to HTTP 502. */
export class UpstreamError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = 'UpstreamError';
  }
}
