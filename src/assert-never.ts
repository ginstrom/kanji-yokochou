/** Ends a switch over a union: a member without a case makes the call fail to compile. */
export function assertNever(value: never): never {
  throw new Error(`unhandled case: ${String(value)}`);
}
