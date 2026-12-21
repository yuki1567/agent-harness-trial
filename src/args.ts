export type ParsedArgs = {
  name: string | undefined;
  greeting: string | undefined;
  suffix: string | undefined;
  upper: boolean;
  repeat: number;
};

export function parseArgs(args: string[]): ParsedArgs {
  const positional: string[] = [];
  let upper = false;
  let repeat = 1;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--upper") {
      upper = true;
    } else if (arg === "--repeat") {
      i++;
      const value = args[i];
      if (value === undefined) {
        throw new Error("--repeat の後に回数を指定してください");
      }
      if (!/^(?:[1-9]|10)$/.test(value)) {
        throw new Error("--repeat には1から10までの整数を指定してください");
      }
      repeat = Number(value);
    } else if (arg !== undefined) {
      positional.push(arg);
    }
  }
  return {
    name: positional[0],
    greeting: positional[1],
    suffix: positional[2],
    upper,
    repeat,
  };
}
