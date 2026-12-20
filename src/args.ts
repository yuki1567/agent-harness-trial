export type ParsedArgs = {
  name: string | undefined;
  greeting: string | undefined;
  upper: boolean;
};

export function parseArgs(args: string[]): ParsedArgs {
  const positional = args.filter((arg) => arg !== "--upper");
  return {
    name: positional[0],
    greeting: positional[1],
    upper: positional.length !== args.length,
  };
}
