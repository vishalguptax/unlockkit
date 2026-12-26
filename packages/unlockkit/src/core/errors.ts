export type UnlockErrorCode =
  | "cancelled"
  | "unsupported"
  | "insecure-context"
  | "invalid-domain"
  | "verification-failed"
  | "aborted"
  | "storage"
  | "unknown";

export class UnlockError extends Error {
  override readonly name: string = "UnlockError";
  readonly code: UnlockErrorCode;

  constructor(code: UnlockErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.code = code;
  }
}
